import { MEDAL } from "@/lib/leaderboard";
import type { LeaderboardPeriod } from "@/lib/types";

type Counts = Record<LeaderboardPeriod, [number, number, number]>;

/** Medals won in the daily and monthly Top 10 (1st, 2nd, 3rd place). */
export function AchievementsCard({ counts, empty }: { counts: Counts; empty: string }) {
  const total = [...counts.daily, ...counts.monthly].reduce((a, b) => a + b, 0);
  return (
    <section className="rounded-[var(--radius-card)] border border-amber-300/70 bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 p-4 dark:border-amber-400/30 dark:from-amber-500/10 dark:via-transparent dark:to-transparent" aria-labelledby="achievements-title">
      <h2 id="achievements-title" className="flex items-baseline justify-between text-[14px] font-bold">
        <span>🏆 Achievements</span>
        <span className="text-[12px] font-medium text-muted tabular-nums">{total} {total === 1 ? "medal" : "medals"}</span>
      </h2>
      {total === 0 ? (
        <p className="mt-2 text-[13px] text-muted">{empty}</p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["monthly", "daily"] as const).map((period) => (
            <div key={period} className="rounded-2xl bg-surface/80 p-3 ring-1 ring-amber-200/70 dark:ring-amber-400/20">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{period === "monthly" ? "Monthly top 3" : "Daily top 3"}</p>
              <ul className="mt-2 flex justify-between">
                {counts[period].map((n, i) => (
                  <li key={i} className={`flex flex-col items-center ${n ? "" : "opacity-35 grayscale"}`} aria-label={`${n} × ${["1st", "2nd", "3rd"][i]} place, ${period}`}>
                    <span className="text-2xl leading-none" aria-hidden="true">{MEDAL[i]}</span>
                    <span className="mt-1 text-[13px] font-bold tabular-nums" aria-hidden="true">×{n}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
