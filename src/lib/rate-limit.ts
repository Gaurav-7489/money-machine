/**
 * A small per-IP limit for the AI routes, per server instance (good enough
 * to stop one person running up the bill; a shared store is the next step).
 */
const hits = new Map<string, number[]>();

export function rateLimited(req: Request, bucket: string, perHour: number): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= perHour) return true;
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}
