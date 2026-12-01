"use client";

import { Loader2, Search, Upload, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFeedback } from "@/components/feedback";
import { Sheet } from "@/components/ui";
import { MAX_GIF_BYTES, saveMedia, useMediaUrl } from "@/lib/media";

/**
 * GIFs and stickers, searched like in a chat app (search bar, quick categories,
 * endless scrolling). Results come from /api/gifs, which calls a free Tenor or
 * GIPHY key kept on the server. Picked GIFs are saved as "url:<media url>".
 * People can also upload their own .gif (kept on the device in the preview).
 */

/** Hosts a saved "url:" GIF may load from. */
const GIF_HOSTS = /^https:\/\/(media\d?\.tenor\.com|media\d?\.giphy\.com|i\.giphy\.com)\//;
export const safeGifUrl = (u: string) => (GIF_HOSTS.test(u) ? u : null);

const giphyId = (id: string) => (/^[A-Za-z0-9]{4,40}$/.test(id) ? id : null);

export function GifView({ id, size = "md" }: { id: string; size?: "sm" | "md" | "lg" }) {
  if (id.startsWith("media:")) return <UploadedGif id={id.slice(6)} size={size} />;
  const cls = size === "sm" ? "max-h-24" : size === "lg" ? "max-h-[420px] w-full" : "max-h-48";
  let src: string | null = null;
  if (id.startsWith("url:")) src = safeGifUrl(id.slice(4));
  else if (id.startsWith("giphy:")) {
    const gid = giphyId(id.slice(6));
    if (gid) src = `https://media.giphy.com/media/${gid}/${size === "lg" ? "giphy" : "200"}.gif`;
  }
  // Older posts may point at the retired built-in reaction cards: show nothing.
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="GIF" loading="lazy" className={`rounded-xl object-contain ${cls}`} />;
}

function UploadedGif({ id, size }: { id: string; size: "sm" | "md" | "lg" }) {
  const { url, missing } = useMediaUrl(id);
  const cls = size === "sm" ? "max-h-24" : size === "lg" ? "max-h-[420px] w-full" : "max-h-48";
  if (missing) return <p className="rounded-xl bg-elevated px-3 py-2 text-xs text-muted">GIF saved on another device</p>;
  if (!url) return <div className={`skeleton h-24 w-36`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="GIF" className={`rounded-xl object-contain ${cls}`} />;
}

type Hit = { id: string; preview: string; url: string; w: number; h: number; title: string };
type Kind = "gifs" | "stickers";
type Feed = { items: Hit[]; next: string | null; loading: boolean; error: "" | "not_configured" | "failed"; provider: "tenor" | "giphy" | null };

const CHIPS = ["Hi", "Haha", "Love", "Sad", "Wow", "Yes", "No", "Thank you", "Congrats", "Money", "Dance", "OMG", "Party", "Deal", "Hug", "Bye"];

/** Pages through /api/gifs: first page when the query changes, more on `loadMore`. */
function useGifSearch(q: string, kind: Kind, enabled: boolean) {
  const [feed, setFeed] = useState<Feed>({ items: [], next: null, loading: false, error: "", provider: null });
  const busy = useRef(false);
  const key = `${kind}|${q.trim()}`;
  const keyRef = useRef(key);
  keyRef.current = key;

  const fetchPage = useCallback(async (pos: string | null, reset: boolean, signal?: AbortSignal) => {
    const at = keyRef.current;
    busy.current = true;
    setFeed((f) => ({ ...f, loading: true, error: "", ...(reset ? { items: [], next: null } : {}) }));
    try {
      const p = new URLSearchParams({ type: kind });
      if (q.trim()) p.set("q", q.trim());
      if (pos) p.set("pos", pos);
      const res = await fetch(`/api/gifs?${p}`, { signal });
      if (res.status === 503) throw new Error("not_configured");
      if (!res.ok) throw new Error("failed");
      const json = (await res.json()) as { items: Hit[]; next: string | null; provider: "tenor" | "giphy" };
      if (at !== keyRef.current) return;
      setFeed((f) => {
        const seen = new Set(reset ? [] : f.items.map((x) => x.id));
        const fresh = json.items.filter((x) => !seen.has(x.id) && safeGifUrl(x.url) && safeGifUrl(x.preview));
        return { items: reset ? fresh : [...f.items, ...fresh], next: json.next, loading: false, error: "", provider: json.provider };
      });
    } catch (e) {
      if ((e as Error).name === "AbortError" || at !== keyRef.current) return;
      setFeed((f) => ({ ...f, loading: false, error: (e as Error).message === "not_configured" ? "not_configured" : "failed" }));
    } finally {
      busy.current = false;
    }
  }, [q, kind]);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => void fetchPage(null, true, ctrl.signal), q.trim() ? 300 : 0);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [fetchPage, enabled, q]);

  const loadMore = useCallback(() => {
    if (!busy.current && feed.next && !feed.error) void fetchPage(feed.next, false);
  }, [feed.next, feed.error, fetchPage]);

  return { ...feed, loadMore };
}

/** Splits hits into equal-height columns so new pages don't reshuffle earlier ones. */
function columns(items: Hit[], n: number): Hit[][] {
  const cols: Hit[][] = Array.from({ length: n }, () => []);
  const heights = new Array<number>(n).fill(0);
  for (const it of items) {
    const i = heights.indexOf(Math.min(...heights));
    cols[i]!.push(it);
    heights[i]! += it.h / it.w;
  }
  return cols;
}

export function GifPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind>("gifs");
  const { toast } = useFeedback();
  const feed = useGifSearch(q, kind, open);
  const cols = useMemo(() => columns(feed.items, 3), [feed.items]);
  const { loadMore } = feed;

  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  // Endless scrolling: fetch the next page when the bottom comes into view.
  useEffect(() => {
    const el = endRef.current;
    if (!el || !open) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && loadMore(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [open, loadMore]);

  function pick(id: string) {
    onPick(id);
    onClose();
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "image/gif") return toast("Please pick a .gif file.", "error");
    if (file.size > MAX_GIF_BYTES) return toast("That GIF is over 8 MB. Please pick a smaller one.", "error");
    setBusy(true);
    try {
      pick(`media:${await saveMedia(file)}`);
    } catch {
      toast("We couldn't save that GIF on this device.", "error");
    } finally {
      setBusy(false);
    }
  }

  const term = q.trim().toLowerCase();
  const chip = "press h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold";

  return (
    <Sheet open={open} onClose={onClose} title={kind === "gifs" ? "GIFs" : "Stickers"}>
      <div className="sticky -top-4 z-10 -mx-5 -mt-4 bg-surface px-5 pb-3 pt-4">
        <div role="tablist" aria-label="GIFs or stickers" className="mx-auto mb-3 grid w-52 grid-cols-2 rounded-full bg-elevated p-1">
          {(["gifs", "stickers"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`press h-8 rounded-full text-[13px] font-bold ${kind === k ? "bg-surface shadow-sm ring-1 ring-line" : "text-muted"}`}>
              {k === "gifs" ? "GIF" : "Stickers"}
            </button>
          ))}
        </div>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <div className="relative w-40 shrink-0 focus-within:w-56 [transition:width_.2s]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <label htmlFor="gif-q" className="sr-only">Search {kind === "gifs" ? "GIFs" : "stickers"}</label>
            <input
              id="gif-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Search"
              className="h-9 w-full rounded-full bg-elevated pl-9 pr-8 text-[14px] outline-none ring-brand-400 focus:ring-2"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} className="absolute right-1 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {CHIPS.map((c) => (
            <button key={c} type="button" onClick={() => setQ(term === c.toLowerCase() ? "" : c)} aria-pressed={term === c.toLowerCase()} className={`${chip} ${term === c.toLowerCase() ? "bg-ink text-canvas" : "bg-elevated"}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {feed.error === "not_configured" ? (
        <p className="py-8 text-center text-sm text-muted">GIF search isn&apos;t switched on yet. Add a free TENOR_API_KEY or GIPHY_API_KEY on the server. You can still upload your own GIF below.</p>
      ) : feed.items.length > 0 ? (
        <div className="grid grid-cols-3 gap-1.5">
          {cols.map((col, i) => (
            <ul key={i} className="flex flex-col gap-1.5">
              {col.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => pick(`url:${h.url}`)} className={`press block w-full overflow-hidden rounded-lg ring-brand-400 hover:ring-2 ${kind === "gifs" ? "bg-elevated" : ""}`} style={{ aspectRatio: `${h.w} / ${h.h}` }} aria-label={`Send ${kind === "gifs" ? "GIF" : "sticker"}: ${h.title}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={h.preview} alt="" loading="lazy" className="block h-full w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : feed.loading ? (
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => <div key={i} className={`skeleton rounded-lg ${i % 2 ? "h-32" : "h-24"}`} />)}
        </div>
      ) : feed.error ? (
        <p className="py-8 text-center text-sm text-muted">We couldn&apos;t load GIFs. Check your connection and try again.</p>
      ) : (
        <p className="py-8 text-center text-sm text-muted">No {kind === "gifs" ? "GIFs" : "stickers"} found{term ? ` for “${q.trim()}”` : ""}. Try another word.</p>
      )}

      <div ref={endRef} className="h-px" />
      {feed.loading && feed.items.length > 0 && <Loader2 className="mx-auto my-3 h-5 w-5 animate-spin text-muted" aria-label="Loading more" />}
      <p className="sr-only" aria-live="polite">{feed.loading ? "Loading" : `${feed.items.length} results`}</p>
      {feed.provider && <p className="mt-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Powered by {feed.provider === "tenor" ? "Tenor" : "GIPHY"}</p>}
      <input ref={fileRef} type="file" accept="image/gif" className="sr-only" onChange={upload} tabIndex={-1} />
      <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="press mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 text-sm font-semibold text-brand-700 hover:bg-brand-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload your own GIF
      </button>
    </Sheet>
  );
}
