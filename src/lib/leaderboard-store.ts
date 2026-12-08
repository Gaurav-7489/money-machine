/**
 * Shared leaderboard storage. Like live-store, it uses Upstash Redis over REST
 * when UPSTASH_REDIS_REST_URL / _TOKEN (or the Vercel KV equivalents) are set,
 * and falls back to this server's memory otherwise (development only: on
 * Vercel each server instance would keep its own board).
 *
 * Keys: mm:lb:<role>:<period>:<key>        sorted set, member id → score
 *       mm:lb:who                          hash, member id → JSON { name, handle }
 */
import type { LeaderboardPeriod, Role } from "./types";

export type Who = { name: string; handle: string };
export type Row = { id: string; score: number } & Who;

const mem = { boards: new Map<string, Map<string, number>>(), who: new Map<string, string>(), verified: new Map<string, Role>() };

function redis() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export const durable = () => !!redis();

async function pipeline(cmds: (string | number)[][]): Promise<unknown[]> {
  const r = redis()!;
  const res = await fetch(`${r.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${r.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  const bad = out.find((x) => x.error);
  if (bad) throw new Error(bad.error);
  return out.map((x) => x.result);
}

const boardKey = (role: Role, period: LeaderboardPeriod, key: string) => `mm:lb:${role}:${period}:${key}`;
const WHO = "mm:lb:who";
const VERIFIED = "mm:lb:verified";
/** Boards are kept for 400 days. */
const TTL = 400 * 86_400;

function parseWho(raw: unknown): Who {
  try {
    const w = JSON.parse(String(raw)) as Partial<Who>;
    return { name: w.name ?? "Member", handle: w.handle ?? "" };
  } catch {
    return { name: "Member", handle: "" };
  }
}

/** Record this member's score for the open periods. */
export async function submit(id: string, role: Role, who: Who, scores: { period: LeaderboardPeriod; key: string; score: number | null }[]): Promise<void> {
  if (redis()) {
    const cmds: (string | number)[][] = [["HSET", WHO, id, JSON.stringify(who)]];
    for (const s of scores) {
      const k = boardKey(role, s.period, s.key);
      cmds.push(s.score === null ? ["ZREM", k, id] : ["ZADD", k, s.score, id], ["EXPIRE", k, TTL]);
    }
    await pipeline(cmds);
    return;
  }
  mem.who.set(id, JSON.stringify(who));
  for (const s of scores) {
    const k = boardKey(role, s.period, s.key);
    const b = mem.boards.get(k) ?? new Map<string, number>();
    if (s.score === null) b.delete(id);
    else b.set(id, s.score);
    mem.boards.set(k, b);
  }
}

/** The top `n` of a board, highest score first. */
export async function top(role: Role, period: LeaderboardPeriod, key: string, n: number): Promise<Row[]> {
  const k = boardKey(role, period, key);
  let pairs: [string, number][];
  if (redis()) {
    const [flat] = (await pipeline([["ZRANGE", k, 0, n - 1, "REV", "WITHSCORES"]])) as [string[]];
    pairs = [];
    for (let i = 0; i < (flat?.length ?? 0); i += 2) pairs.push([flat[i]!, Number(flat[i + 1])]);
  } else {
    pairs = [...(mem.boards.get(k) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  }
  if (!pairs.length) return [];
  const whos = redis() ? ((await pipeline([["HMGET", WHO, ...pairs.map(([id]) => id)]])) as [unknown[]])[0] : pairs.map(([id]) => mem.who.get(id));
  return pairs.map(([id, score], i) => ({ id, score, ...parseWho(whos[i]) }));
}

/** This member's rank (1-based) and score on each board, or null when not on it. */
export async function ranks(id: string, role: Role, boards: { period: LeaderboardPeriod; key: string }[]): Promise<({ rank: number; score: number } | null)[]> {
  if (!boards.length) return [];
  if (redis()) {
    const cmds = boards.flatMap((b) => [["ZREVRANK", boardKey(role, b.period, b.key), id], ["ZSCORE", boardKey(role, b.period, b.key), id]]);
    const out = await pipeline(cmds);
    return boards.map((_, i) => (out[i * 2] === null || out[i * 2] === undefined ? null : { rank: Number(out[i * 2]) + 1, score: Number(out[i * 2 + 1]) }));
  }
  return boards.map((b) => {
    const board = mem.boards.get(boardKey(role, b.period, b.key));
    const score = board?.get(id);
    if (!board || score === undefined) return null;
    return { rank: [...board.values()].filter((v) => v > score).length + 1, score };
  });
}

/** The side (creator / business) of a member whose checkout was already confirmed as paid; saves a Stripe call per request. */
export async function verifiedRole(id: string): Promise<Role | null> {
  const v = redis() ? (await pipeline([["HGET", VERIFIED, id]]))[0] : mem.verified.get(id);
  return v === "creator" || v === "business" ? v : null;
}
export async function markVerified(id: string, role: Role): Promise<void> {
  if (redis()) await pipeline([["HSET", VERIFIED, id, role]]);
  else mem.verified.set(id, role);
}
