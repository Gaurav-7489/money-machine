import { NextResponse } from "next/server";
import { markJoined } from "@/lib/live-store";
import { stripe } from "@/lib/stripe";
import { isSide } from "@/lib/plans";
import { normalizeCode, ownerOf, syncReferrals } from "@/lib/referral";

export const runtime = "nodejs";

/** Stripe calls this after a checkout. Endpoint: /api/stripe/webhook, event: checkout.session.completed. */
export async function POST(req: Request) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  let event;
  try {
    event = s.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
      await markJoined(session.id);
      // Joined with a friend's code: count it for the friend now (their free month starts after 2).
      const ref = normalizeCode(session.metadata?.referred_by);
      if (ref) {
        try {
          const owner = await ownerOf(s, ref);
          const side = owner?.metadata.side;
          if (owner && isSide(side)) await syncReferrals(s, owner, side);
        } catch (e) {
          // Not fatal: the friend's Subscription page counts again when it loads.
          console.error("webhook: referral sync failed", e);
        }
      }
    }
  }
  return NextResponse.json({ received: true });
}
