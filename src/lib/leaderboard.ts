/**
 * Leaderboards: the top 10 creators by money earned (tracked in Money Machine)
 * and the top 10 businesses by how much their sales grew, every day and every
 * month. Shared by the browser and the /api/leaderboard route.
 *
 * Times are UAE time (UTC+4, no daylight saving). A day or month is finalized
 * at CUTOFF_HOUR_UAE; with 0 that is midnight, the very end of the day / month.
 */
import type { FinancialRecord, LeaderboardPeriod, Role } from "./types";

export const UAE_OFFSET_HOURS = 4;
/** Hour (UAE time) at which a day / month closes. 0 = midnight (end of day). Use 12 for noon. */
export const CUTOFF_HOUR_UAE = 0;
/** Tracking starts on 1 February 2027, at the cut-off hour UAE time. */
export const TRACKING_START = Date.UTC(2027, 1, 1, CUTOFF_HOUR_UAE - UAE_OFFSET_HOURS);
export const BOARD_SIZE = 10;

const H = 3_600_000;
/** Shift a timestamp so that the UAE cut-off lands on 00:00 UTC; then UTC dates are board days. */
const SHIFT = (UAE_OFFSET_HOURS - CUTOFF_HOUR_UAE) * H;
const shifted = (t: number) => new Date(t + SHIFT);

export interface Period {
  period: LeaderboardPeriod;
  /** 2027-02-14 (daily) or 2027-02 (monthly) */
  key: string;
  start: number;
  /** when it is finalized (exclusive end) */
  end: number;
}

export function periodAt(period: LeaderboardPeriod, t: number): Period {
  const d = shifted(t);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (period === "daily") {
    const start = Date.UTC(y, m, d.getUTCDate()) - SHIFT;
    return { period, key: new Date(start + SHIFT).toISOString().slice(0, 10), start, end: start + 24 * H };
  }
  const start = Date.UTC(y, m, 1) - SHIFT;
  return { period, key: new Date(start + SHIFT).toISOString().slice(0, 7), start, end: Date.UTC(y, m + 1, 1) - SHIFT };
}

/** The period just before `p`. */
export const previousPeriod = (p: Period): Period => periodAt(p.period, p.start - 1);

/** Parse a period key back into its period (null if malformed). */
export function periodFromKey(period: LeaderboardPeriod, key: string): Period | null {
  const re = period === "daily" ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}$/;
  if (!re.test(key)) return null;
  const t = Date.parse(period === "daily" ? `${key}T00:00:00Z` : `${key}-01T00:00:00Z`);
  if (Number.isNaN(t)) return null;
  const p = periodAt(period, t - SHIFT);
  return p.key === key ? p : null;
}

/** True once tracking has started. */
export const trackingStarted = (now = Date.now()) => now >= TRACKING_START;

/** The most recent finalized periods (newest first), never before tracking started. */
export function finishedPeriods(period: LeaderboardPeriod, count: number, now = Date.now()): Period[] {
  const out: Period[] = [];
  let p = previousPeriod(periodAt(period, now));
  while (out.length < count && p.start >= periodAt(period, TRACKING_START).start && p.end <= now) {
    out.push(p);
    p = previousPeriod(p);
  }
  return out;
}

/** Creator earnings count toward the period in which they were added to Money Machine (no back-filling a board). */
function earned(records: FinancialRecord[], p: Period): number {
  const from = Math.max(p.start, TRACKING_START);
  return records
    .filter((r) => r.kind === "income")
    .filter((r) => {
      const t = Date.parse(r.createdAt);
      return t >= from && t < p.end;
    })
    .reduce((s, r) => s + r.amount, 0);
}

/** Business sales count on the day they were made (midday UAE time of the record's date). */
function sales(records: FinancialRecord[], p: Period): number {
  return records
    .filter((r) => r.kind === "revenue")
    .filter((r) => {
      const t = Date.parse(`${r.date}T12:00:00+04:00`);
      return t >= p.start && t < p.end;
    })
    .reduce((s, r) => s + r.amount, 0);
}

/** Business sales in a period and the one before it, and the growth in percent (null without an earlier period to compare). */
export function salesGrowth(records: FinancialRecord[], p: Period) {
  const now = sales(records, p);
  const before = sales(records, previousPeriod(p));
  return { now, before, percent: before > 0 ? Math.round(((now - before) / before) * 100) : null };
}

/** What this account submits for a period: creators' dollars earned, businesses' sales growth %. */
export function scoreFor(role: Role, records: FinancialRecord[], p: Period): number | null {
  if (p.end <= TRACKING_START) return null;
  if (role === "creator") {
    const v = earned(records, p);
    return v > 0 ? v : null;
  }
  return salesGrowth(records, p).percent;
}

export const MEDAL = ["🥇", "🥈", "🥉"] as const;
export const medal = (rank: number) => MEDAL[rank - 1] ?? "";

/** "in 3h 12m", "in 2d 4h", "in 45s". */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

export function periodLabel(p: Period): string {
  const mid = new Date(p.start + SHIFT);
  return p.period === "daily"
    ? mid.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : mid.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Medals for the profile's Achievements card: how many 1st, 2nd and 3rd places, daily and monthly. */
export function medalCounts(list: { rank: number; period: LeaderboardPeriod }[]): Record<LeaderboardPeriod, [number, number, number]> {
  const count = (period: LeaderboardPeriod, rank: number) => list.filter((a) => a.rank === rank && a.period === period).length;
  return {
    daily: [count("daily", 1), count("daily", 2), count("daily", 3)],
    monthly: [count("monthly", 1), count("monthly", 2), count("monthly", 3)],
  };
}
