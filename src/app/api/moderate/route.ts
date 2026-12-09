import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { aiConfigured, review } from "@/lib/ai";
import { rateLimited } from "@/lib/rate-limit";

/**
 * POST { kind: "report" | "post", reportedFor?, text, images[] }
 *   -> { status: "removed", category, reason } | { status: "kept", reason } | { status: "unavailable" }
 * Reviews a reported post, or a new post, against the community rules.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  kind: z.enum(["report", "post"]),
  reportedFor: z.string().max(80).optional(),
  text: z.string().max(4000),
  images: z.array(z.string().max(3_000_000)).max(6),
});

export async function POST(req: Request) {
  if (!aiConfigured()) return NextResponse.json({ status: "unavailable" });
  if (rateLimited(req, "moderate", 30)) return NextResponse.json({ status: "unavailable", error: "Too many requests" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    const v = await review(parsed.data);
    if (!v) return NextResponse.json({ status: "unavailable" });
    return NextResponse.json(v.violates && v.category !== "none" ? { status: "removed", category: v.category, reason: v.reason } : { status: "kept", reason: v.reason });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return NextResponse.json({ status: "unavailable", error: "Busy, try again" }, { status: 429 });
    if (err instanceof Anthropic.APIError) console.error("moderate: API error", err.status, err.message);
    else console.error("moderate:", err);
    return NextResponse.json({ status: "unavailable" }, { status: 502 });
  }
}
