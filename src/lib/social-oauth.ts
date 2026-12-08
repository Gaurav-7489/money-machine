/**
 * "Connect Instagram" / "Connect YouTube": each creator logs in with their own
 * account (OAuth). No API keys or links are typed in. At connect time we read
 * the account name and last 30 days of views, then hand them to the app.
 *
 * Setup (your hosting environment):
 *  - INSTAGRAM_CLIENT_ID, INSTAGRAM_CLIENT_SECRET: a Meta app with "Instagram API with Instagram Login"
 *  - GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET: a Google Cloud OAuth client with YouTube Data API v3 and YouTube Analytics API enabled
 * Redirect URIs to register: <your site>/api/social/instagram/callback and <your site>/api/social/youtube/callback
 */

export type Provider = "instagram" | "youtube";
export const isProvider = (v: unknown): v is Provider => v === "instagram" || v === "youtube";

export type Connected = { account: string; views?: number };

const env = (p: Provider) =>
  p === "instagram"
    ? { id: process.env.INSTAGRAM_CLIENT_ID, secret: process.env.INSTAGRAM_CLIENT_SECRET }
    : { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET };

export const isConfigured = (p: Provider) => {
  const e = env(p);
  return !!(e.id && e.secret);
};

export const redirectUri = (origin: string, p: Provider) => `${origin}/api/social/${p}/callback`;

export function authorizeUrl(p: Provider, origin: string, state: string): string {
  const { id } = env(p);
  const q = new URLSearchParams({ client_id: id!, redirect_uri: redirectUri(origin, p), response_type: "code", state });
  if (p === "instagram") {
    q.set("scope", "instagram_business_basic,instagram_business_manage_insights");
    return `https://www.instagram.com/oauth/authorize?${q}`;
  }
  q.set("scope", "https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly");
  q.set("access_type", "online");
  q.set("prompt", "select_account");
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

async function json(res: Response) {
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !body) throw new Error(`HTTP ${res.status}`);
  return body;
}

/** Swaps the login code for a token, then reads the account and its last-30-day views. The token is not kept. */
export async function finishConnect(p: Provider, origin: string, code: string): Promise<Connected> {
  const { id, secret } = env(p);
  const form = new URLSearchParams({ client_id: id!, client_secret: secret!, grant_type: "authorization_code", redirect_uri: redirectUri(origin, p), code });
  const until = new Date();
  const since = new Date(until.getTime() - 30 * 86_400_000);

  if (p === "instagram") {
    const tok = await json(await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body: form }));
    const token = String(tok.access_token ?? "");
    const me = await json(await fetch(`https://graph.instagram.com/me?fields=username&access_token=${encodeURIComponent(token)}`));
    let views: number | undefined;
    try {
      const q = new URLSearchParams({ metric: "views", period: "day", metric_type: "total_value", since: String(Math.floor(since.getTime() / 1000)), until: String(Math.floor(until.getTime() / 1000)), access_token: token });
      const ins = await json(await fetch(`https://graph.instagram.com/me/insights?${q}`));
      const v = (ins.data as { total_value?: { value?: number } }[] | undefined)?.[0]?.total_value?.value;
      if (typeof v === "number") views = v;
    } catch {
      // Personal accounts have no insights; the account still connects.
    }
    return { account: `@${String(me.username ?? "instagram")}`, views };
  }

  const tok = await json(await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: form }));
  const auth = { Authorization: `Bearer ${String(tok.access_token ?? "")}` };
  const ch = await json(await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: auth }));
  const snippet = (ch.items as { snippet?: { title?: string; customUrl?: string } }[] | undefined)?.[0]?.snippet;
  if (!snippet) throw new Error("no channel");
  let views: number | undefined;
  try {
    const q = new URLSearchParams({ ids: "channel==MINE", startDate: day(since), endDate: day(until), metrics: "views" });
    const rep = await json(await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${q}`, { headers: auth }));
    const v = (rep.rows as number[][] | undefined)?.[0]?.[0];
    if (typeof v === "number") views = v;
  } catch {
    // Analytics can lag for new channels; the channel still connects.
  }
  return { account: snippet.customUrl || snippet.title || "YouTube channel", views };
}
