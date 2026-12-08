import { NextResponse, type NextRequest } from "next/server";
import { finishConnect, isProvider } from "@/lib/social-oauth";

export const runtime = "nodejs";

/** Back from the login page: read the account, then return to the profile with the result. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const origin = req.nextUrl.origin;
  if (!isProvider(provider)) return NextResponse.redirect(`${origin}/profile`);
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expected = req.cookies.get(`mm_oauth_${provider}`)?.value;
  const fail = (why: string) => {
    const res = NextResponse.redirect(`${origin}/profile?social_error=${provider}:${why}`);
    res.cookies.delete({ name: `mm_oauth_${provider}`, path: "/api/social" });
    return res;
  };
  if (!code) return fail("cancelled");
  if (!state || state !== expected) return fail("expired");
  try {
    const { account, views } = await finishConnect(provider, origin, code);
    const q = new URLSearchParams({ social: provider, account });
    if (views !== undefined) q.set("views", String(views));
    const res = NextResponse.redirect(`${origin}/profile?${q}`);
    res.cookies.delete({ name: `mm_oauth_${provider}`, path: "/api/social" });
    return res;
  } catch (e) {
    console.error(`social: ${provider} connect failed`, e);
    return fail("failed");
  }
}
