import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { BOARD_SIZE, TRACKING_START, finishedPeriods, periodAt, periodLabel, previousPeriod, trackingStarted, type Period } from "@/lib/leaderboard";
import { durable, markVerified, ranks, submit, top, verifiedRole } from "@/lib/leaderboard-store";
import { isSide } from "@/lib/plans";
import { stripe } from "@/lib/stripe";
import type { LeaderboardPeriod, Role } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily and monthly top 10: creators by dollars earned, businesses by sales growth (%).
 *
 * GET  ?role=creator&period=daily&when=current|previous[&me=cs_…]   -> BoardView
 * GET  ?achievements=1&me=cs_…                                       -> { role, finishes: Finish[] }
 * POST { me: cs_…, name, handle, scores: [{ period, key, score }] }  -> { ok: true }
 *
 * `me` is the Stripe Checkout session id the member paid with (kept on their
 * device). Only paid members can appear on a board; their side (creator /
 * business) comes from that checkout, not from the request. Session ids are
 * never returned: rows only say which one is "you".
 */
export type BoardRow = { rank: number; name: string; handle: string; score: number; you: boolean };
export type BoardView = { role: Role; period: LeaderboardPeriod; key: string; label: string; start: number; end: number; startsAt: number; started: boolean; rows: BoardRow[]; you: { rank: number; score: number } | null; durable: boolean };
export type Finish = { period: LeaderboardPeriod; key: string; rank: number; score: number };

const CS = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const memberId = (cs: string) => createHash("sha256").update(`mm-lb:${cs}`).digest("hex").slice(0, 20);
const isPeriod = (v: unknown): v is LeaderboardPeriod => v === "daily" || v === "monthly";
const MAX_SCORE = { creator: 100_000_000, business: 100_000 } as const;

/** The paid member behind a checkout session id, or an error response. */
async function member(cs: unknown): Promise<{ id: string; role: Role } | { error: NextResponse }> {
  if (typeof cs !== "string" || !CS.test(cs)) return { error: NextResponse.json({ error: "Only paying members are on the leaderboard." }, { status: 403 }) };
  const id = memberId(cs);
  const known = await verifiedRole(id);
  if (known) return { id, role: known };
  const s = stripe();
  if (!s) return { error: NextResponse.json({ error: "Payments are not switched on yet." }, { status: 503 }) };
  try {
    const session = await s.checkout.sessions.retrieve(cs);
    const paid = session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required");
    const side = session.metadata?.side;
    if (!paid || !isSide(side)) return { error: NextResponse.json({ error: "Only paying members are on the leaderboard." }, { status: 403 }) };
    await markVerified(id, side);
    return { id, role: side };
  } catch {
    return { error: NextResponse.json({ error: "Only paying members are on the leaderboard." }, { status: 403 }) };
  }
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const now = Date.now();
  try {
    if (q.get("achievements")) {
      const m = await member(q.get("me"));
      if ("error" in m) return m.error;
      const boards = [...finishedPeriods("daily", 7, now), ...finishedPeriods("monthly", 2, now)];
      const found = await ranks(m.id, m.role, boards);
      const finishes: Finish[] = boards.flatMap((b, i) => {
        const r = found[i];
        return r && r.rank <= 3 ? [{ period: b.period, key: b.key, rank: r.rank, score: r.score }] : [];
      });
      return NextResponse.json({ role: m.role, finishes }, { headers: { "Cache-Control": "no-store" } });
    }

    const role = q.get("role");
    const period = q.get("period");
    if (!isSide(role) || !isPeriod(period)) return NextResponse.json({ error: "Choose role and period." }, { status: 400 });
    const current = periodAt(period, Math.max(now, TRACKING_START));
    const p: Period = q.get("when") === "previous" ? previousPeriod(current) : current;
    const rows = await top(role, period, p.key, BOARD_SIZE);
    const meParam = q.get("me");
    const me = meParam && CS.test(meParam) ? memberId(meParam) : null;
    const you = me ? (await ranks(me, role, [p]))[0] ?? null : null;
    const view: BoardView = {
      role,
      period,
      key: p.key,
      label: periodLabel(p),
      start: p.start,
      end: p.end,
      startsAt: TRACKING_START,
      started: trackingStarted(now),
      rows: rows.map((r, i) => ({ rank: i + 1, name: r.name, handle: r.handle, score: r.score, you: r.id === me })),
      you,
      durable: durable(),
    };
    return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("leaderboard: read failed", e);
    return NextResponse.json({ error: "We couldn't load the leaderboard." }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { me?: unknown; name?: unknown; handle?: unknown; scores?: unknown } | null;
  if (!trackingStarted()) return NextResponse.json({ error: "Tracking starts on 1 February." }, { status: 409 });
  const m = await member(body?.me);
  if ("error" in m) return m.error;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  const handle = typeof body?.handle === "string" ? body.handle.trim().replace(/^@/, "").slice(0, 40) : "";
  if (!name) return NextResponse.json({ error: "Add your name first." }, { status: 400 });

  // Only the open day and month can change; a finished period is final.
  const now = Date.now();
  const open = { daily: periodAt("daily", now).key, monthly: periodAt("monthly", now).key };
  const scores = (Array.isArray(body?.scores) ? body.scores : [])
    .map((x) => x as { period?: unknown; key?: unknown; score?: unknown })
    .filter((x): x is { period: LeaderboardPeriod; key: string; score: number | null } => isPeriod(x.period) && x.key === open[x.period] && (x.score === null || (typeof x.score === "number" && Number.isFinite(x.score))))
    // Only positive results rank: money earned, or sales that grew.
    .map((x) => ({ period: x.period, key: x.key, score: x.score !== null && x.score > 0 ? Math.round(Math.min(x.score, MAX_SCORE[m.role])) : null }));
  try {
    await submit(m.id, m.role, { name, handle }, scores);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("leaderboard: write failed", e);
    return NextResponse.json({ error: "We couldn't update the leaderboard." }, { status: 502 });
  }
}
