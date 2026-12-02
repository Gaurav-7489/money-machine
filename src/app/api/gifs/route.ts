import { NextResponse } from "next/server";

/**
 * GIF and sticker search for the picker in posts, comments and DMs.
 * Proxies GIPHY so the API key stays on the server. Set GIPHY_API_KEY
 * (or the older NEXT_PUBLIC_GIPHY_API_KEY) in the environment.
 */
export const dynamic = "force-dynamic";

const KEY = process.env.GIPHY_API_KEY || process.env.NEXT_PUBLIC_GIPHY_API_KEY || "";
const PAGE = 30;
const ID = /^[A-Za-z0-9]{4,40}$/;

type GiphyImage = { url: string; width: string; height: string };
type GiphyItem = { id: string; title: string; images: { fixed_width?: GiphyImage; fixed_width_downsampled?: GiphyImage } };

export async function GET(req: Request) {
  if (!KEY) return NextResponse.json({ configured: false, items: [], next: null });
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 50);
  const type = searchParams.get("type") === "stickers" ? "stickers" : "gifs";
  const offset = Math.min(4900, Math.max(0, Number(searchParams.get("offset")) || 0));

  const params = new URLSearchParams({ api_key: KEY, limit: String(PAGE), offset: String(offset), rating: "pg-13" });
  if (q) params.set("q", q);
  const url = `https://api.giphy.com/v1/${type}/${q ? "search" : "trending"}?${params}`;

  try {
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as { data: GiphyItem[]; pagination?: { total_count?: number; count?: number; offset?: number } };
    const items = json.data
      .filter((d) => ID.test(d.id))
      .map((d) => {
        const img = d.images.fixed_width_downsampled ?? d.images.fixed_width;
        return { id: d.id, title: d.title || "GIF", preview: img?.url ?? "", w: Number(img?.width) || 200, h: Number(img?.height) || 200 };
      })
      .filter((d) => d.preview);
    const total = json.pagination?.total_count ?? 0;
    const nextOffset = offset + (json.pagination?.count ?? json.data.length);
    const next = json.data.length > 0 && nextOffset < Math.min(total || Infinity, 5000) ? nextOffset : null;
    return NextResponse.json({ configured: true, items, next }, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch {
    return NextResponse.json({ configured: true, items: [], next: null, error: true }, { status: 502 });
  }
}
