import { describe, expect, it } from "vitest";
import { TRACKING_START, achievementLines, finishedPeriods, periodAt, periodFromKey, previousPeriod, salesGrowth, scoreFor } from "./leaderboard";
import type { FinancialRecord } from "./types";

const rec = (kind: FinancialRecord["kind"], amount: number, createdAt: string): FinancialRecord => ({ id: createdAt + amount, kind, title: "x", amount, category: "other", date: createdAt.slice(0, 10), source: "self_reported", createdAt });

describe("leaderboard periods (UAE time, midnight cut-off)", () => {
  it("tracking starts at midnight UAE on 1 Feb 2027", () => {
    expect(new Date(TRACKING_START).toISOString()).toBe("2027-01-31T20:00:00.000Z");
  });

  it("a UAE day runs 20:00 UTC to 20:00 UTC", () => {
    const p = periodAt("daily", Date.parse("2027-02-14T21:30:00Z")); // 01:30 on the 15th in Dubai
    expect(p.key).toBe("2027-02-15");
    expect(new Date(p.start).toISOString()).toBe("2027-02-14T20:00:00.000Z");
    expect(new Date(p.end).toISOString()).toBe("2027-02-15T20:00:00.000Z");
  });

  it("a month ends at midnight UAE on its last day", () => {
    const p = periodAt("monthly", Date.parse("2027-02-28T19:59:00Z"));
    expect(p.key).toBe("2027-02");
    expect(new Date(p.end).toISOString()).toBe("2027-02-28T20:00:00.000Z");
    expect(periodAt("monthly", p.end).key).toBe("2027-03");
    expect(previousPeriod(p).key).toBe("2027-01");
  });

  it("parses keys back", () => {
    expect(periodFromKey("daily", "2027-02-15")?.start).toBe(Date.parse("2027-02-14T20:00:00Z"));
    expect(periodFromKey("monthly", "2027-13")).toBeNull();
    expect(periodFromKey("daily", "nope")).toBeNull();
  });

  it("lists finished periods only after tracking starts", () => {
    expect(finishedPeriods("daily", 7, Date.parse("2026-12-08T10:00:00Z"))).toEqual([]);
    const keys = finishedPeriods("daily", 7, Date.parse("2027-02-03T10:00:00Z")).map((p) => p.key);
    expect(keys).toEqual(["2027-02-02", "2027-02-01"]);
  });
});

describe("scores", () => {
  const feb = periodAt("monthly", Date.parse("2027-02-10T00:00:00Z"));
  it("creators: dollars added during the period", () => {
    const r = [rec("income", 500, "2027-02-02T10:00:00Z"), rec("income", 300, "2027-01-20T10:00:00Z"), rec("spending", 99, "2027-02-02T10:00:00Z")];
    expect(scoreFor("creator", r, feb)).toBe(500);
    expect(scoreFor("creator", [], feb)).toBeNull();
  });

  it("businesses: sales growth against the previous period, by sale date", () => {
    const r = [rec("revenue", 1000, "2027-01-15T10:00:00Z"), rec("revenue", 1500, "2027-02-15T10:00:00Z")];
    expect(salesGrowth(r, feb)).toEqual({ now: 1500, before: 1000, percent: 50 });
    expect(scoreFor("business", r, feb)).toBe(50);
    expect(scoreFor("business", [rec("revenue", 900, "2027-02-15T10:00:00Z")], feb)).toBeNull();
  });
});

it("groups achievements for the profile", () => {
  const lines = achievementLines([
    { rank: 1, period: "monthly" },
    { rank: 1, period: "monthly" },
    { rank: 2, period: "daily" },
  ]);
  expect(lines).toEqual([
    { rank: 1, period: "monthly", count: 2 },
    { rank: 2, period: "daily", count: 1 },
  ]);
});
