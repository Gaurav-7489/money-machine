"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Crown, Share2, Sparkles, Trophy, X } from "lucide-react";
import { Avatar } from "./art";
import { LogoMark } from "./logo";
import { useFeedback } from "./feedback";
import { formatMoney } from "@/lib/format";
import { useMoney } from "@/lib/hooks";
import { CUTOFF_HOUR_UAE, MEDAL, TRACKING_START, countdown, medal, periodAt, periodFromKey, periodLabel, salesGrowth, scoreFor, trackingStarted } from "@/lib/leaderboard";
import { useStore } from "@/lib/store";
import type { Achievement, LeaderboardPeriod, Role } from "@/lib/types";
import type { BoardView, Finish } from "@/app/api/leaderboard/route";

/** Ticks every second while mounted. */
function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

const localTime = (t: number) => new Date(t).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const scoreText = (role: Role, v: number) => (role === "creator" ? formatMoney(v) : `+${v}%`);
const cutoffText = CUTOFF_HOUR_UAE === 0 ? "midnight" : CUTOFF_HOUR_UAE === 12 ? "12 pm" : `${CUTOFF_HOUR_UAE}:00`;

const PODIUM = [
  "bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-50 ring-amber-300 dark:from-amber-500/30 dark:via-amber-400/15 dark:to-transparent dark:ring-amber-400/50",
  "bg-gradient-to-r from-slate-200 via-slate-100 to-white ring-slate-300 dark:from-slate-400/25 dark:via-slate-300/10 dark:to-transparent dark:ring-slate-400/40",
  "bg-gradient-to-r from-orange-200 via-orange-100 to-orange-50 ring-orange-300 dark:from-orange-500/25 dark:via-orange-400/10 dark:to-transparent dark:ring-orange-400/40",
];
const BADGE = ["Champion", "Runner-up", "Third place"];

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1">
      {options.map(([id, text]) => (
        <button key={id} role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={`press h-8 rounded-full text-[13px] font-semibold ${value === id ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** The board itself: live top 10 with timers, or the countdown before tracking starts. */
export function LeaderboardBoard({ onPreview }: { onPreview: () => void }) {
  const { session, checkoutSessionId } = useStore();
  const [role, setRole] = useState<Role>(session?.role ?? "creator");
  const [period, setPeriod] = useState<LeaderboardPeriod>("daily");
  const [when, setWhen] = useState<"current" | "previous">("current");
  const [data, setData] = useState<{ state: "loading" } | { state: "error"; message: string } | { state: "ok"; board: BoardView }>({ state: "loading" });
  const now = useNow();
  const started = trackingStarted(now);

  const load = useCallback(async () => {
    if (!trackingStarted()) return;
    setData({ state: "loading" });
    try {
      const qs = new URLSearchParams({ role, period, when, ...(checkoutSessionId ? { me: checkoutSessionId } : {}) });
      const res = await fetch(`/api/leaderboard?${qs}`, { cache: "no-store" });
      const json = (await res.json()) as BoardView & { error?: string };
      if (!res.ok) return setData({ state: "error", message: json.error ?? "We couldn't load the leaderboard." });
      setData({ state: "ok", board: json });
    } catch {
      setData({ state: "error", message: "We couldn't reach the leaderboard. Check your connection." });
    }
  }, [role, period, when, checkoutSessionId]);

  useEffect(() => {
    void load();
  }, [load, started]);

  const open = periodAt(period, Math.max(now, TRACKING_START));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Segmented label="Who" value={role} onChange={setRole} options={[["creator", "Creators"], ["business", "Businesses"]]} />
        <Segmented label="Period" value={period} onChange={setPeriod} options={[["daily", "Daily"], ["monthly", "Monthly"]]} />
      </div>
      <p className="text-[13px] text-muted">
        {role === "creator" ? "Top 10 creators by money earned and tracked in Money Machine." : "Top 10 businesses by how much their sales grew."}
      </p>

      {!started ? (
        <div className="rounded-2xl border border-line bg-surface p-5 text-center">
          <Trophy className="mx-auto h-8 w-8 text-amber-500" />
          <p className="mt-2 font-bold">Tracking starts 1 February</p>
          <p className="font-display mt-1 text-3xl tabular-nums" aria-live="off">{countdown(TRACKING_START - now)}</p>
          <p className="mt-1 text-[12px] text-muted">Starts {localTime(TRACKING_START)} your time (midnight in the UAE).</p>
          <ul className="mt-4 space-y-1.5 text-left text-[13px] text-muted">
            <li>🏁 A daily and a monthly winner list, for creators and for businesses.</li>
            <li>⏱️ Days and months close at {cutoffText} UAE time. The timer shows it in your time.</li>
            <li>🥇🥈🥉 The top 3 get a medal on their profile and a pop-up to share.</li>
          </ul>
          <button onClick={onPreview} className="press mt-4 inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-semibold hover:bg-elevated">
            <Sparkles className="h-4 w-4" /> See the winner pop-up
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-elevated px-3.5 py-2.5 text-[13px]">
            {when === "current" ? (
              <span>
                <span className="font-semibold">{periodLabel(open)}</span> · final in <span className="font-bold tabular-nums">{countdown(open.end - now)}</span>
                <span className="block text-[11px] text-muted">Closes {localTime(open.end)} your time</span>
              </span>
            ) : (
              <span><span className="font-semibold">{data.state === "ok" ? data.board.label : "…"}</span> · final results</span>
            )}
            <button onClick={() => setWhen(when === "current" ? "previous" : "current")} className="press shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold hover:bg-canvas">
              {when === "current" ? (period === "daily" ? "Yesterday's winners" : "Last month's winners") : "Live now"}
            </button>
          </div>

          {data.state === "loading" ? (
            <div className="space-y-2" aria-label="Loading leaderboard">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14 rounded-2xl" />)}</div>
          ) : data.state === "error" ? (
            <p role="alert" className="rounded-2xl border border-line p-4 text-center text-[13px] text-muted">{data.message} <button onClick={() => void load()} className="font-semibold text-ink underline">Try again</button></p>
          ) : data.board.rows.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-[13px] text-muted">
              {when === "current" ? "No one is on the board yet. Add your earnings in Money Machine to be first." : "No results for that period."}
            </p>
          ) : (
            <ol className="space-y-1.5">
              {data.board.rows.map((r) => (
                <li key={r.rank} className={`flex items-center gap-3 rounded-2xl px-3 ${r.rank <= 3 ? `py-3 ring-1 ${PODIUM[r.rank - 1]}` : "py-2"} ${r.you ? "outline outline-2 outline-brand-500" : ""}`}>
                  <span className={`grid w-8 shrink-0 place-items-center font-bold tabular-nums ${r.rank <= 3 ? "text-2xl" : "text-[15px] text-muted"}`}>{r.rank <= 3 ? medal(r.rank) : r.rank}</span>
                  <span className="relative">
                    <Avatar name={r.name} tone={role === "business" ? "violet" : "rose"} square={role === "business"} />
                    {r.rank === 1 && <Crown className="absolute -top-3 left-1/2 h-4 w-4 -translate-x-1/2 fill-amber-400 text-amber-500" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${r.rank <= 3 ? "text-[15px] font-bold" : "text-[14px] font-semibold"}`}>{r.name}{r.you && <span className="ml-1.5 rounded-full bg-brand-600 px-1.5 py-px align-middle text-[10px] font-bold text-white">YOU</span>}</span>
                    <span className="block truncate text-[12px] text-muted">{r.rank <= 3 ? BADGE[r.rank - 1] : r.handle ? `@${r.handle}` : ""}</span>
                  </span>
                  <span className={`shrink-0 font-bold tabular-nums ${r.rank <= 3 ? "text-[16px]" : "text-[14px]"}`}>{scoreText(role, r.score)}</span>
                </li>
              ))}
            </ol>
          )}
          {data.state === "ok" && when === "current" && data.board.you && data.board.you.rank > 10 && (
            <p className="text-center text-[13px] text-muted">You're #{data.board.you.rank} right now · {scoreText(role, data.board.you.score)}</p>
          )}
          {!checkoutSessionId && <p className="text-center text-[12px] text-muted">Only paying members appear on the board. <Link href="/subscription" className="font-semibold underline">Membership</Link></p>}
        </>
      )}
    </div>
  );
}

/** The slide-down panel under the top banner. */
export function LeaderboardPanel({ open, onClose, onPreview }: { open: boolean; onClose: () => void; onPreview: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="lb-back" className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} aria-hidden="true" />
          <motion.section
            key="lb-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Leaderboard"
            className="fixed inset-x-0 top-0 z-50 mx-auto max-h-[88dvh] max-w-xl overflow-y-auto rounded-b-[28px] border-b border-line bg-canvas px-4 pb-2 pt-safe shadow-2xl"
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.5, bottom: 0 }}
            onDragEnd={(_, info) => { if (info.offset.y < -80 || info.velocity.y < -500) onClose(); }}
          >
            <div className="flex items-center gap-2 pb-3 pt-4">
              <Trophy className="h-5 w-5 text-amber-500" />
              <h2 className="flex-1 text-lg font-bold">Top 10</h2>
              <button onClick={onClose} className="press grid h-9 w-9 place-items-center rounded-full hover:bg-elevated" aria-label="Close leaderboard"><X className="h-4 w-4" /></button>
            </div>
            <LeaderboardBoard onPreview={onPreview} />
            <button onClick={onClose} className="mx-auto mt-3 block h-6 w-full" aria-label="Slide up to close">
              <span className="mx-auto block h-1.5 w-12 rounded-full bg-line" />
            </button>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}

/** The pull-tab in the middle of the top banner: tap it, or drag it down, to open the leaderboard. */
export function LeaderboardTab({ onOpen }: { onOpen: () => void }) {
  const now = useNow(30_000);
  return (
    <motion.button
      onClick={onOpen}
      onPan={(_, info) => { if (info.offset.y > 18) onOpen(); }}
      className="press mx-auto flex h-9 touch-none items-center gap-1.5 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-100 via-yellow-50 to-amber-100 px-3.5 text-[13px] font-bold text-amber-900 shadow-sm dark:border-amber-400/40 dark:from-amber-500/20 dark:via-amber-400/10 dark:to-amber-500/20 dark:text-amber-200"
      aria-label="Open the Top 10 leaderboard"
    >
      <Trophy className="h-4 w-4" />
      {trackingStarted(now) ? "Top 10" : "Top 10 · Feb 1"}
      <ChevronDown className="h-4 w-4" />
    </motion.button>
  );
}

const CONFETTI = ["#10b981", "#fbbf24", "#f472b6", "#60a5fa", "#a78bfa", "#34d399"];

/** The congratulations card. Made to look good in a screenshot. */
export function Celebration({ achievement, preview, onClose }: { achievement: Achievement | null; preview?: boolean; onClose: () => void }) {
  const { session, records } = useStore();
  const { summary } = useMoney();
  const { toast } = useFeedback();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (achievement && !d.open) d.showModal();
    if (!achievement && d.open) d.close();
  }, [achievement]);
  const pieces = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 9) * 0.12, dx: `${((i * 53) % 120) - 60}px`, color: CONFETTI[i % CONFETTI.length]! })), []);
  if (!session) return null;

  const a = achievement;
  const p = a ? periodFromKey(a.period, a.key) : null;
  const monthly = a?.period === "monthly";
  const growth = a && p && a.role === "business" ? salesGrowth(records, p) : null;
  const title = a ? (a.rank === 1 ? "You're number 1!" : `You made the top ${a.rank}!`) : "";

  async function share() {
    if (!a) return;
    const text = a.role === "creator"
      ? `${medal(a.rank)} Top ${a.rank} creator on Money Machine ${monthly ? "this month" : "today"}! I made ${formatMoney(a.value)} using Money Machine.`
      : `${medal(a.rank)} Top ${a.rank} business on Money Machine ${monthly ? "this month" : "today"}! My sales grew ${a.value}% after joining Money Machine.`;
    try {
      if (navigator.share) await navigator.share({ text, url: window.location.origin });
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.origin}`);
        toast("Copied. Paste it anywhere to share!");
      }
    } catch {
      /* share sheet closed */
    }
  }

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label="Congratulations" className="m-auto w-[min(24rem,calc(100%-1.5rem))] overflow-visible bg-transparent p-0 backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      {a && p && (
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 -top-6 h-0 overflow-visible" aria-hidden="true">
            {pieces.map((c, i) => <span key={i} className="confetti-piece" style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, ["--dx" as string]: c.dx }} />)}
          </div>
          {/* The card people screenshot */}
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500 p-6 text-center text-white shadow-2xl">
            <span className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10" aria-hidden="true" />
            <span className="absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-amber-300/20" aria-hidden="true" />
            <p className="relative text-[12px] font-semibold uppercase tracking-[0.2em] text-white/80">{monthly ? "Monthly" : "Daily"} leaderboard · {periodLabel(p)}</p>
            <div className="medal-in relative mx-auto mt-4 grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br from-amber-200 via-yellow-300 to-amber-500 text-6xl shadow-[0_10px_40px_rgba(251,191,36,0.55)] ring-4 ring-white/40">
              {MEDAL[a.rank - 1]}
            </div>
            <h2 className="relative mt-4 text-[28px] font-extrabold leading-tight">Congratulations, {session.displayName.split(" ")[0]}!</h2>
            <p className="relative mt-1 text-[17px] font-bold text-amber-200">{title}</p>
            <p className="relative text-[14px] text-white/90">Top {a.rank} {a.role === "creator" ? "creator" : "business"} of the {monthly ? "month" : "day"}</p>
            {a.role === "creator" ? (
              <div className="relative mt-5 rounded-2xl bg-white/12 px-4 py-4 ring-1 ring-white/20">
                <p className="text-[13px] text-white/85">You have made</p>
                <p className="font-display text-5xl font-bold tabular-nums">{formatMoney(a.value)}</p>
                <p className="mt-1 text-[13px] text-white/85">using Money Machine {monthly ? "this month" : "that day"}</p>
                {summary.total > a.value && <p className="mt-2 border-t border-white/20 pt-2 text-[12px] text-white/80">{formatMoney(summary.total)} earned with Money Machine so far</p>}
              </div>
            ) : (
              <div className="relative mt-5 rounded-2xl bg-white/12 px-4 py-4 ring-1 ring-white/20">
                <p className="text-[13px] text-white/85">You've increased your sales by</p>
                <p className="font-display text-5xl font-bold tabular-nums">{a.value}%</p>
                <p className="mt-1 text-[13px] text-white/85">after joining Money Machine</p>
                {growth && growth.before > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/20 pt-3 text-[12px]">
                    <p><span className="block text-white/75">{monthly ? "Last month" : "Day before"}</span><span className="text-[17px] font-bold tabular-nums">{formatMoney(growth.before)}</span></p>
                    <p><span className="block text-white/75">{monthly ? "This month" : "That day"}</span><span className="text-[17px] font-bold tabular-nums">{formatMoney(growth.now)}</span></p>
                  </div>
                )}
              </div>
            )}
            <p className="relative mt-5 flex items-center justify-center gap-2 text-[13px] font-semibold text-white/90">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-white"><LogoMark className="h-5 w-5" /></span>
              Money Machine · @{session.handle}
            </p>
            {preview && <p className="relative mt-2 text-[11px] text-white/70">Preview with sample numbers</p>}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => void share()} className="press inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-white text-sm font-semibold text-emerald-800"><Share2 className="h-4 w-4" /> Share</button>
            <button onClick={onClose} className="press h-11 rounded-full border border-white/40 text-sm font-semibold text-white">Close</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** Keeps this member's scores on the board, collects new top-3 finishes and shows the pop-up for them. */
export function useLeaderboardSync() {
  const { session, records, checkoutSessionId, achievements, update, ready } = useStore();
  const now = useNow(60_000);
  const started = trackingStarted(now);
  const day = started ? periodAt("daily", now).key : "";

  // Send this period's score (debounced) whenever records change or a new day starts.
  useEffect(() => {
    if (!ready || !session || !checkoutSessionId || !started) return;
    const t = setTimeout(() => {
      const scores = (["daily", "monthly"] as const).map((period) => {
        const p = periodAt(period, Date.now());
        return { period, key: p.key, score: scoreFor(session.role, records, p) };
      });
      void fetch("/api/leaderboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ me: checkoutSessionId, name: session.displayName, handle: session.handle, scores }) }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [ready, session, records, checkoutSessionId, started, day]);

  // After a day or month is finalized, look for new top-3 finishes.
  useEffect(() => {
    if (!ready || !session || !checkoutSessionId || !started) return;
    let gone = false;
    void (async () => {
      try {
        const res = await fetch(`/api/leaderboard?achievements=1&me=${encodeURIComponent(checkoutSessionId)}`, { cache: "no-store" });
        if (!res.ok || gone) return;
        const { role, finishes } = (await res.json()) as { role: Role; finishes: Finish[] };
        const at = new Date().toISOString();
        update((s) => {
          const have = new Set(s.achievements.map((a) => a.id));
          const fresh = finishes.map((f) => ({ id: `${role}:${f.period}:${f.key}`, role, period: f.period, key: f.key, rank: f.rank, value: f.score, seen: false, at })).filter((a) => !have.has(a.id));
          return fresh.length ? { ...s, achievements: [...s.achievements, ...fresh] } : s;
        });
      } catch {
        /* offline: try again next time */
      }
    })();
    return () => {
      gone = true;
    };
  }, [ready, session, checkoutSessionId, started, day, update]);

  const next = achievements.find((a) => !a.seen) ?? null;
  const dismiss = useCallback((id: string) => update((s) => ({ ...s, achievements: s.achievements.map((a) => (a.id === id ? { ...a, seen: true } : a)) })), [update]);
  return { next, dismiss };
}

/** Example finish for "See the winner pop-up" before tracking starts. */
export function previewAchievement(role: Role): Achievement {
  const p = periodAt("monthly", Math.max(Date.now(), TRACKING_START));
  return { id: "preview", role, period: "monthly", key: p.key, rank: 1, value: role === "creator" ? 2450 : 38, seen: false, at: new Date().toISOString() };
}
