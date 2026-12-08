/**
 * "Next month free": every member gets a referral code. When 2 people join
 * with it and pay, the member's next month is free (a one-time discount worth
 * one month, applied to their next invoice automatically).
 *
 * Everything lives in Stripe, no extra database:
 *  - the member's code:          subscription.metadata.ref_code
 *  - who joined with a code:     subscription.metadata.referred_by on the new member's subscription
 *  - free months already given:  subscription.metadata.ref_rewards
 * Lookups use Stripe Search (subscriptions.search).
 */
import { randomInt } from "node:crypto";
import type Stripe from "stripe";
import { PLANS, type Side } from "./plans";

export const REFERRALS_NEEDED = 2;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE = /^[A-Z0-9]{4,12}$/;

export const normalizeCode = (v: unknown) => (typeof v === "string" ? v.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") : "");

export type ReferralView = {
  code: string;
  needed: number;
  /** people who joined with the code and paid, newest first */
  joined: { name: string; at: string }[];
  /** free months earned so far (one per REFERRALS_NEEDED people) */
  earned: number;
  /** a free month is waiting on the next invoice */
  pending: boolean;
};

function newCode(): string {
  return Array.from({ length: 7 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

/** Status values that mean the person paid at checkout. */
const PAID = new Set(["trialing", "active", "past_due", "canceled", "unpaid", "paused"]);

/** The member's code, created on first use. */
export async function ensureCode(s: Stripe, sub: Stripe.Subscription): Promise<{ sub: Stripe.Subscription; code: string }> {
  const have = sub.metadata.ref_code;
  if (have && CODE.test(have)) return { sub, code: have };
  const code = newCode();
  const next = await s.subscriptions.update(sub.id, { metadata: { ...sub.metadata, ref_code: code } });
  return { sub: next, code };
}

/** The live subscription that owns a code, or null. */
export async function ownerOf(s: Stripe, code: string): Promise<Stripe.Subscription | null> {
  if (!CODE.test(code)) return null;
  const res = await s.subscriptions.search({ query: `metadata['ref_code']:'${code}'`, limit: 5 });
  return res.data.find((x) => x.status === "active" || x.status === "trialing" || x.status === "past_due") ?? null;
}

/** First name (or a masked email) of someone who joined: never the full email. */
function displayName(c: Stripe.Customer | Stripe.DeletedCustomer | string | null): string {
  if (!c || typeof c === "string" || c.deleted) return "New member";
  const first = c.name?.trim().split(/\s+/)[0];
  if (first) return first;
  const email = c.email ?? "";
  return email ? `${email.slice(0, 2)}•••@${email.split("@")[1] ?? ""}` : "New member";
}

const discountCount = (sub: Stripe.Subscription) => (sub.discounts ?? []).length;
const couponId = (side: Side) => `mm_ref_free_month_${side}`;

/** One month off, once: covers a whole monthly invoice, or a month's worth off a yearly renewal. */
async function ensureCoupon(s: Stripe, side: Side): Promise<string> {
  const id = couponId(side);
  try {
    await s.coupons.retrieve(id);
  } catch {
    await s.coupons.create({ id, name: "Free month · 2 friends joined", amount_off: PLANS[side].monthly * 100, currency: "usd", duration: "once" });
  }
  return id;
}

/**
 * Count who joined with this member's code and give a free month for every
 * REFERRALS_NEEDED paid joins. Safe to call often: one free month waits on
 * the invoice at a time, and ref_rewards records what was already given.
 */
export async function syncReferrals(s: Stripe, sub: Stripe.Subscription, side: Side): Promise<{ sub: Stripe.Subscription; view: ReferralView }> {
  const ensured = await ensureCode(s, sub);
  sub = ensured.sub;
  const { code } = ensured;
  const res = await s.subscriptions.search({ query: `metadata['referred_by']:'${code}'`, limit: 100, expand: ["data.customer"] });
  const joined = res.data
    .filter((x) => x.id !== sub.id && PAID.has(x.status))
    .sort((a, b) => b.created - a.created)
    .map((x) => ({ name: displayName(x.customer as Stripe.Customer | Stripe.DeletedCustomer | string | null), at: new Date(x.created * 1000).toISOString() }));

  const earned = Math.floor(joined.length / REFERRALS_NEEDED);
  const given = Number(sub.metadata.ref_rewards ?? 0) || 0;
  const live = sub.status === "active" || sub.status === "trialing" || sub.status === "past_due";
  let pending = sub.metadata.ref_pending === "1" && discountCount(sub) > 0;
  if (live && earned > given && discountCount(sub) === 0) {
    const coupon = await ensureCoupon(s, side);
    sub = await s.subscriptions.update(sub.id, { discounts: [{ coupon }], metadata: { ...sub.metadata, ref_rewards: String(given + 1), ref_pending: "1" } });
    pending = true;
  }
  return { sub, view: { code, needed: REFERRALS_NEEDED, joined, earned, pending } };
}
