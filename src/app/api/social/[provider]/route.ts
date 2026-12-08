import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, isConfigured, isProvider } from "@/lib/social-oauth";

export const runtime = "nodejs";

/** Sends the creator to Instagram or Google to log in and allow access. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const origin = req.nextUrl.origin;
  if (!isProvider(provider)) return NextResponse.redirect(`${origin}/profile`);
  if (!isConfigured(provider)) return NextResponse.redirect(`${origin}/profile?social_error=${provider}:setup`);
  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(provider, origin, state));
  res.cookies.set(`mm_oauth_${provider}`, state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/social" });
  return res;
}
