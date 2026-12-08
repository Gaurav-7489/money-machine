import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { isSide, PLANS, type Billing, type Side } from "@/lib/plans";
import { stripe } from "@/lib/stripe";
import { syncReferrals, type ReferralView } from "@/lib/referral";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The member's subscription, looked up from the Stripe Checkout session id they
 * came back with after paying (saved on their device at onboarding).
 *
 * Until real accounts exist, that id is what proves which subscription is
 * theirs, so it is only ever read from the request, never listed or guessed.
 *
 * GET  /api/subscription?id=cs_...                     -> SubscriptionView
 * POST /api/subscription { id, action }                -> SubscriptionView
 *      action: "cancel" (at the end of the paid period) | "resume" | "yearly"
 */
export type SubscriptionView = {
  side: Side;
  billing: Billing;
  status: "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "other";
  /** dollars charged at the next payment */
  amount: number;
  startedAt: string;
  /** next payment date, or when access ends if cancelling */
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** whole months since the subscription started (the first month counts as 1) */
  months: number;
  /** dollars paid so far, from Stripe invoices */
  paid: number;
  /** "next month free" code and progress; null if it couldn't be loaded */
  referral: ReferralView | null;
};

const ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

async function load(s: Stripe, id: string): Promise<{ sub: Stripe.Subscription; side: Side } | null> {
  const cs = await s.checkout.sessions.retrieve(id);
  const subId = typeof cs.subscription === "string" ? cs.subscription : cs.subscription?.id;
  if (!subId) return null;
  const sub = await s.subscriptions.retrieve(subId);
  const side = sub.metadata.side ?? cs.metadata?.side;
  return isSide(side) ? { sub, side } : null;
}

function monthsBetween(from: Date, to: Date) {
  return Math.max(1, (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth()) + (to.getUTCDate() >= from.getUTCDate() ? 1 : 0));
}

async function view(s: Stripe, sub: Stripe.Subscription, side: Side): Promise<SubscriptionView> {
  let referral: ReferralView | null = null;
  try {
    const r = await syncReferrals(s, sub, side);
    sub = r.sub;
    referral = r.view;
  } catch (e) {
    console.error("subscription: referrals unavailable", e);
  }
  const item = sub.items.data[0];
  const billing: Billing = item?.price.recurring?.interval === "year" ? "yearly" : "monthly";
  const invoices = await s.invoices.list({ subscription: sub.id, status: "paid", limit: 100 });
  const started = new Date(sub.start_date * 1000);
  const known = ["trialing", "active", "past_due", "canceled", "incomplete"] as const;
  return {
    side,
    billing,
    status: (known as readonly string[]).includes(sub.status) ? (sub.status as SubscriptionView["status"]) : "other",
    amount: Math.round((item?.price.unit_amount ?? 0) / 100),
    startedAt: started.toISOString(),
    periodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    months: monthsBetween(started, new Date()),
    paid: Math.round(invoices.data.reduce((t, i) => t + i.amount_paid, 0) / 100),
    referral,
  };
}

function guard(id: unknown) {
  const s = stripe();
  if (!s) return { error: NextResponse.json({ error: "Payments are not switched on yet." }, { status: 503 }) };
  if (typeof id !== "string" || !ID.test(id)) return { error: NextResponse.json({ error: "No subscription found on this device." }, { status: 404 }) };
  return { s, id };
}

export async function GET(req: Request) {
  const g = guard(new URL(req.url).searchParams.get("id"));
  if ("error" in g) return g.error;
  try {
    const found = await load(g.s, g.id);
    if (!found) return NextResponse.json({ error: "No subscription found." }, { status: 404 });
    return NextResponse.json(await view(g.s, found.sub, found.side), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("subscription: lookup failed", e);
    return NextResponse.json({ error: "We couldn't load your subscription." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: unknown; action?: unknown } | null;
  const g = guard(body?.id);
  if ("error" in g) return g.error;
  const { s } = g;
  try {
    const found = await load(s, g.id);
    if (!found) return NextResponse.json({ error: "No subscription found." }, { status: 404 });
    let { sub } = found;
    const { side } = found;

    if (body?.action === "cancel") {
      sub = await s.subscriptions.update(sub.id, { cancel_at_period_end: true });
    } else if (body?.action === "resume") {
      sub = await s.subscriptions.update(sub.id, { cancel_at_period_end: false });
    } else if (body?.action === "yearly") {
      const item = sub.items.data[0];
      if (!item) throw new Error("subscription has no items");
      if (item.price.recurring?.interval === "year") return NextResponse.json(await view(s, sub, side));
      const product = typeof item.price.product === "string" ? item.price.product : item.price.product.id;
      // Switch to the yearly price now: the year is charged today, with credit for any unused paid month.
      sub = await s.subscriptions.update(sub.id, {
        items: [{ id: item.id, price_data: { currency: "usd", product, unit_amount: PLANS[side].yearly * 100, recurring: { interval: "year" } } }],
        ...(sub.status === "trialing" ? { trial_end: "now" as const } : {}),
        proration_behavior: "always_invoice",
        cancel_at_period_end: false,
        metadata: { ...sub.metadata, billing: "yearly" },
      });
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    return NextResponse.json(await view(s, sub, side));
  } catch (e) {
    console.error("subscription: update failed", e);
    return NextResponse.json({ error: "We couldn't change your subscription. Please try again." }, { status: 502 });
  }
}
