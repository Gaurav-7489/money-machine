/**
 * Badge levels 1–30. A level is reached by the lifetime total of money earned
 * (creators) or spent (businesses) through Money Machine, in US dollars.
 * Badges start at $5,000 and top out at $12,000,000.
 */
import type { FinancialRecord, Role } from "./types";

export type TierId = "silver" | "copper" | "gold" | "diamond" | "fenix" | "ethereal";

export const TIERS: { id: TierId; name: string; motto: string; from: number; to: number }[] = [
  { id: "silver", name: "Silver", motto: "Start strong", from: 1, to: 5 },
  { id: "copper", name: "Copper", motto: "Keep going", from: 6, to: 10 },
  { id: "gold", name: "Gold", motto: "Reach higher", from: 11, to: 15 },
  { id: "diamond", name: "Diamond", motto: "Dream bigger", from: 16, to: 20 },
  { id: "fenix", name: "Fenix", motto: "Rise higher", from: 21, to: 25 },
  { id: "ethereal", name: "Ethereal", motto: "Legendary status", from: 26, to: 30 },
];

/** Lifetime dollars needed for each level; index 0 is level 1. */
export const LEVEL_AMOUNTS = [
  5_000, 6_500, 8_500, 11_000, 15_000,
  20_000, 25_000, 35_000, 45_000, 60_000,
  75_000, 100_000, 130_000, 170_000, 220_000,
  300_000, 400_000, 500_000, 650_000, 850_000,
  1_100_000, 1_400_000, 1_800_000, 2_400_000, 3_200_000,
  4_200_000, 5_500_000, 7_000_000, 9_000_000, 12_000_000,
] as const;

export const MAX_LEVEL = LEVEL_AMOUNTS.length;

export const tierOf = (level: number) => TIERS.find((t) => level >= t.from && level <= t.to) ?? TIERS[0]!;
export const levelArt = (level: number) => `/badges/level-${Math.min(Math.max(level, 1), MAX_LEVEL)}.webp`;
/** The badge art cut out on a transparent background. */
export const frameArt = (level: number) => `/badges/frame-${Math.min(Math.max(level, 1), MAX_LEVEL)}.webp`;

/** The level reached with this lifetime total (0 = no badge yet). */
export function levelFor(total: number): number {
  let level = 0;
  for (const [i, amount] of LEVEL_AMOUNTS.entries()) if (total >= amount) level = i + 1;
  return level;
}

/** Lifetime total that counts toward levels: income for creators, spending for businesses. */
export function lifetimeTotal(role: Role, records: FinancialRecord[]): number {
  const kind = role === "business" ? "spending" : "income";
  return records.filter((r) => r.kind === kind).reduce((s, r) => s + r.amount, 0);
}

/** Where an account stands: its level, the next one, and progress toward it (0–1). */
export function levelProgress(total: number) {
  const level = levelFor(total);
  const next = level < MAX_LEVEL ? level + 1 : null;
  const from = level ? LEVEL_AMOUNTS[level - 1]! : 0;
  const to = next ? LEVEL_AMOUNTS[next - 1]! : from;
  return { level, next, toNext: next ? to - total : 0, progress: next ? Math.min(1, Math.max(0, (total - from) / (to - from))) : 1 };
}
