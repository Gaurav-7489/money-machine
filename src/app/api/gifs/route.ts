import { NextResponse } from "next/server";

/**
 * GIF and sticker search for the pickers in the feed, comments and DMs.
 *
 * Uses a free key kept on the server (never shipped to the browser):
 *  - TENOR_API_KEY: Google's Tenor API v2 (free, from Google Cloud console), or
 *  - GIPHY_API_KEY: GIPHY's free developer key (developers.giphy.com).
 * If both are set, Tenor is used. With neither, the route answers 503 and the
 * picker says GIF search isn't set up yet.
 *
 * GET /api/gifs?q=happy&type=gifs|stickers&pos=<cursor>
 *   -> { items: { id, preview, url, w, h, title }[], next: string | null, provider }
 */
export const dynamic = "force-dynamic";

const TENOR = process.env.TENOR_API_KEY ?? "";
const GIPHY = process.env.GIPHY_API_KEY ?? process.env.NEXT_PUBLIC_GIPHY_API_KEY ?? "";
const LIMIT = 30;

type Item = { id: string; preview: string; url: string; w: number; h: number; title: string };
type Result = { items: Item[]; next: string | null; provider: "tenor" | "giphy" };

async function tenor(q: string, stickers: boolean, pos: string): Promise<Result> {
  const p = new URLSearchParams({ key: TENOR, client_key: "money-machine", limit: String(LIMIT), contentfilter: "medium", media_filter: stickers ? "tinygif_transparent,gif_transparent" : "tinygif,gif" });
  if (q) p.set("q", q);
  if (stickers) p.set("searchfilter", "sticker");
  if (pos) p.set("pos", pos);
  const res = await fetch(`https://tenor.googleapis.com/v2/${q ? "search" : "featured"}?${p}`, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`tenor ${res.status}`);
  type M = { url: string; dims: [number, number] };
  const json = (await res.json()) as { results: { id: string; content_description?: string; media_formats: Record<string, M | undefined> }[]; next?: string };
  const items = json.results.flatMap((r) => {
    const f = r.media_formats;
    const small = stickers ? f.tinygif_transparent : f.tinygif;
    const big = stickers ? f.gif_transparent : f.gif;
    if (!small || !big) return [];
    return [{ id: r.id, preview: small.url, url: big.url, w: small.dims[0] || 1, h: small.dims[1] || 1, title: r.content_description || "GIF" }];
  });
  return { items, next: json.next && json.next !== "0" && items.length ? json.next : null, provider: "tenor" };
}

async function giphy(q: string, stickers: boolean, pos: string): Promise<Result> {
  const offset = Math.max(0, Math.min(4999, Number.parseInt(pos || "0", 10) || 0));
  const p = new URLSearchParams({ api_key: GIPHY, limit: String(LIMIT), offset: String(offset), rating: "pg-13" });
  if (q) p.set("q", q);
  const res = await fetch(`https://api.giphy.com/v1/${stickers ? "stickers" : "gifs"}/${q ? "search" : "trending"}?${p}`, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`giphy ${res.status}`);
  type Img = { url: string; width: string; height: string };
  const json = (await res.json()) as { data: { id: string; title?: string; images: { fixed_width?: Img; fixed_width_downsampled?: Img; original?: Img } }[]; pagination?: { total_count: number; count: number; offset: number } };
  const items = json.data.flatMap((d) => {
    const small = d.images.fixed_width_downsampled ?? d.images.fixed_width;
    const big = d.images.fixed_width ?? d.images.original;
    if (!small || !big) return [];
    return [{ id: d.id, preview: small.url, url: big.url, w: Number(small.width) || 1, h: Number(small.height) || 1, title: d.title || "GIF" }];
  });
  const pg = json.pagination;
  const nextOffset = pg ? pg.offset + pg.count : offset + items.length;
  return { items, next: items.length && (!pg || nextOffset < pg.total_count) && nextOffset < 5000 ? String(nextOffset) : null, provider: "giphy" };
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 80);
  const stickers = sp.get("type") === "stickers";
  const pos = (sp.get("pos") ?? "").slice(0, 200);
  if (!TENOR && !GIPHY) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  try {
    const result = TENOR ? await tenor(q, stickers, pos) : await giphy(q, stickers, pos);
    return NextResponse.json(result, { headers: { "Cache-Control": "public, max-age=120" } });
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
