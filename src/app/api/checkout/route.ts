import { NextResponse } from "next/server";
import { isBilling, isSide, PLANS } from "@/lib/plans";
import { stripe } from "@/lib/stripe";
import { normalizeCode, ownerOf } from "@/lib/referral";

export const runtime = "nodejs";

/**
 * Starts an embedded Stripe Checkout.
 *  - monthly: the first month for $1 today, then the monthly price.
 *  - yearly: the yearly price today, renewing every year.
 *  - a free-access code (FREE_ACCESS_CODES, default JANNATFREE): full access, nothing to pay, no card asked.
 * Body: { side: "creator" | "business", billing?: "monthly" | "yearly", ref?: "<friend's code or free code>" }.
 * Prices come from PLANS on the server; no amount is read from the request.
 */

/** Codes that give full access for free. Only the owner shares these. */
const freeCodes = () =>
  new Set((process.env.FREE_ACCESS_CODES ?? "JANNATFREE").split(",").map((c) => normalizeCode(c)).filter(Boolean));

const FREE_COUPON = "mm_free_access";

/** A 100%-off-forever coupon, made once in your Stripe account the first time it is needed. */
async function freeCoupon(s: NonNullable<ReturnType<typeof stripe>>) {
  try {
    return (await s.coupons.retrieve(FREE_COUPON)).id;
  } catch {
    return (await s.coupons.create({ id: FREE_COUPON, percent_off: 100, duration: "forever", name: "Money Machine · free access" })).id;
  }
}
export async function POST(req: Request) {
  const s = stripe();
  if (!s) return NextResponse.json({ error: "Payments are not switched on yet." }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { side?: unknown; billing?: unknown; ref?: unknown } | null;
  if (!isSide(body?.side)) return NextResponse.json({ error: "Choose creator or business." }, { status: 400 });
  const side = body.side;
  const billing = isBilling(body.billing) ? body.billing : "monthly";
  const plan = PLANS[side];
  const origin = new URL(req.url).origin;
  const name = `Money Machine · ${plan.label}`;
  const return_url = `${origin}/onboarding?role=${side}&session_id={CHECKOUT_SESSION_ID}`;

  const ref = normalizeCode(body.ref);

  // The owner's free-access code: full access, $0 today and every month after, no card needed.
  if (ref && freeCodes().has(ref)) {
    try {
      const session = await s.checkout.sessions.create({
        ui_mode: "embedded_page",
        mode: "subscription",
        line_items: [
          { quantity: 1, price_data: { currency: "usd", unit_amount: plan.monthly * 100, recurring: { interval: "month" }, product_data: { name, description: "Free access code applied." } } },
        ],
        discounts: [{ coupon: await freeCoupon(s) }],
        payment_method_collection: "if_required",
        subscription_data: { metadata: { side, billing: "monthly", free_code: ref } },
        metadata: { side, billing: "monthly", free_code: ref },
        custom_text: { submit: { message: "Free access code applied: nothing to pay, today or later." } },
        return_url,
      });
      return NextResponse.json({ clientSecret: session.client_secret, free: true });
    } catch (e) {
      console.error("checkout: could not create free-access session", e);
      return NextResponse.json({ error: "We couldn't start checkout. Please try again." }, { status: 502 });
    }
  }

  // A friend's referral code: checked against a live member, then kept on the new subscription.
  let referredBy: Record<string, string> = {};
  if (ref) {
    const owner = await ownerOf(s, ref).catch(() => null);
    if (!owner) return NextResponse.json({ error: "That invite code isn't valid. Check it, or leave it empty." }, { status: 400 });
    referredBy = { referred_by: ref };
  }

  try {
    const session =
      billing === "yearly"
        ? await s.checkout.sessions.create({
            ui_mode: "embedded_page",
            mode: "subscription",
            line_items: [
              { quantity: 1, price_data: { currency: "usd", unit_amount: plan.yearly * 100, recurring: { interval: "year" }, product_data: { name, description: `$${plan.yearly} a year. Cancel anytime.` } } },
            ],
            subscription_data: { metadata: { side, billing, ...referredBy } },
            metadata: { side, billing, ...referredBy },
            custom_text: { submit: { message: `$${plan.yearly} today for 1 year. Renews every year; cancel anytime.` } },
            return_url,
          })
        : await s.checkout.sessions.create({
            ui_mode: "embedded_page",
            mode: "subscription",
            line_items: [
              { quantity: 1, price_data: { currency: "usd", unit_amount: plan.monthly * 100, recurring: { interval: "month" }, product_data: { name, description: `$${plan.monthly}/month after your first month. Cancel anytime.` } } },
              { quantity: 1, price_data: { currency: "usd", unit_amount: plan.firstMonth * 100, product_data: { name: "Money Machine · first month" } } },
            ],
            // The one-time $1 line above is charged today; the monthly price starts after the first month.
            subscription_data: { trial_period_days: 30, metadata: { side, billing, ...referredBy } },
            metadata: { side, billing, ...referredBy },
            custom_text: { submit: { message: `$${plan.firstMonth} today, then $${plan.monthly}/month. Cancel anytime.` } },
            return_url,
          });
    return NextResponse.json({ clientSecret: session.client_secret });
  } catch (e) {
    console.error("checkout: could not create session", e);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again." }, { status: 502 });
  }
}
