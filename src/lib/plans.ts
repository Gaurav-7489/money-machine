/**
 * Membership prices. This file is the single source of truth: the checkout and
 * subscription APIs read the amounts from here, so the browser can never choose
 * its own price. Amounts are in US dollars.
 */
export type Side = "creator" | "business";
export type Billing = "monthly" | "yearly";

export const PLANS: Record<Side, { label: string; firstMonth: number; monthly: number; yearly: number }> = {
  creator: { label: "Content creator", firstMonth: 1, monthly: 19, yearly: 199 },
  business: { label: "Business owner", firstMonth: 1, monthly: 29, yearly: 299 },
};

/** What a year costs on the monthly plan minus the yearly price. */
export const yearlySaving = (side: Side) => PLANS[side].monthly * 12 - PLANS[side].yearly;

export const isSide = (v: unknown): v is Side => v === "creator" || v === "business";
export const isBilling = (v: unknown): v is Billing => v === "monthly" || v === "yearly";
