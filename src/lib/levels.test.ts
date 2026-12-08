import { describe, expect, it } from "vitest";
import { LEVEL_AMOUNTS, MAX_LEVEL, levelFor, levelProgress, lifetimeTotal, tierOf } from "./levels";

describe("badge levels", () => {
  it("runs from $5k (level 1) to $12M (level 30), always rising", () => {
    expect(MAX_LEVEL).toBe(30);
    expect(LEVEL_AMOUNTS[0]).toBe(5_000);
    expect(LEVEL_AMOUNTS[29]).toBe(12_000_000);
    for (let i = 1; i < LEVEL_AMOUNTS.length; i++) expect(LEVEL_AMOUNTS[i]).toBeGreaterThan(LEVEL_AMOUNTS[i - 1]!);
  });
  it("maps totals to levels and tiers", () => {
    expect(levelFor(4_999)).toBe(0);
    expect(levelFor(5_000)).toBe(1);
    expect(levelFor(2_400_000)).toBe(24);
    expect(levelFor(50_000_000)).toBe(30);
    expect(tierOf(24).id).toBe("fenix");
    expect(tierOf(26).id).toBe("ethereal");
    expect(levelProgress(5_750)).toMatchObject({ level: 1, next: 2, toNext: 750, progress: 0.5 });
  });
  it("counts income for creators and spending for businesses", () => {
    const r = (kind: "income" | "spending", amount: number) => ({ id: kind + amount, kind, title: "", amount, category: "other" as const, date: "2027-01-01", source: "self_reported" as const, createdAt: "" });
    const recs = [r("income", 100), r("spending", 40)];
    expect(lifetimeTotal("creator", recs)).toBe(100);
    expect(lifetimeTotal("business", recs)).toBe(40);
  });
});
