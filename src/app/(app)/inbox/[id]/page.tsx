"use client";

import { LevelAvatar, useLevelOf } from "@/components/level-badge";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { ArchiveRestore, Ban, Check, CheckCheck, Copy, FileSignature, FolderInput, Handshake, ImagePlus, Link2, Loader2, Menu, MessageCircleOff, Pin, SendHorizontal, Star, Sticker, Trash2, X } from "lucide-react";
import { MediaImage, storePhoto } from "@/components/image-slot";
import { deleteMedia } from "@/lib/media";
import { Avatar, VerifiedMark } from "@/components/art";
import { DealFields, DealSummary, checkDeal, emptyDeal, type DealDraft } from "@/components/deal-form";
import { GifPicker, GifView } from "@/components/feed/gifs";
import { useFeedback } from "@/components/feedback";
import { Button, ButtonLink, EmptyState, PageHeader, SampleTag, Sheet } from "@/components/ui";
import { earningShort } from "@/lib/catalog";
import { timeAgo, uid } from "@/lib/format";
import { profileByHandle } from "@/lib/sample-data";
import { useStore } from "@/lib/store";
import { SITE } from "@/lib/site";
import { folderHref, movableFolder, useThreads, type ViewMessage } from "@/lib/threads";
import type { DealOffer } from "@/lib/types";

const MAX = 2000;

function MatchesCard({ handles }: { handles: string[] }) {
  const { startThread, send, all } = useThreads();
  const { session } = useStore();
  const router = useRouter();
  const levelOf = useLevelOf();
  if (!handles.length) return null;
  return (
    <ul className="mt-2 space-y-2">
      {handles.map((h) => {
        const p = profileByHandle(h);
        if (!p) return null;
        const already = all.some((t) => t.profile.handle === h && t.sentByMe);
        return (
          <li key={h} className="flex items-center gap-3 rounded-xl bg-surface p-2.5 ring-1 ring-line">
            <Link href={`/u/${h}`} className="flex min-w-0 flex-1 items-center gap-2.5">
              <LevelAvatar level={levelOf(h)} name={p.name} tone={p.tone} square={p.kind === "business"} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-muted">{p.niches.join(" · ")}</span>
              </span>
            </Link>
            <button
              disabled={already}
              onClick={() => {
                const id = startThread(h);
                send(id, { body: `Hi ${p.name}! Money Machine matched us, I'd love to work together. ${session?.role === "creator" ? "Here's my profile." : "Are you open to a collab?"} 👋` });
                router.push(`/inbox/${id}`);
              }}
              className="press inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-aurora px-3 text-[12px] font-bold text-on-accent disabled:bg-none disabled:bg-elevated disabled:text-muted"
            >
              {already ? <><Check className="h-3.5 w-3.5" /> Sent</> : "Say hi 👋"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Press and hold (or right-click) a message to open its options. */
function useLongPress(onHold: () => void, ms = 480) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      // Buttons and links inside the bubble keep their own tap.
      if ((e.target as HTMLElement).closest("button, a")) return;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => {
        clear();
        navigator.vibrate?.(15);
        onHold();
      }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("button, a")) return;
      e.preventDefault();
      clear();
      onHold();
    },
  };
}

const SavedMark = () => (
  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300"><FileSignature className="h-3 w-3" /> In contracts</span>
);

function Bubble({ m, level, name, tone, square, saved, onHold, onReply }: { m: ViewMessage; level: number; name: string; tone: Parameters<typeof Avatar>[0]["tone"]; square: boolean; saved: boolean; onHold: () => void; onReply: (kind: "accept" | "counter" | "decline", deal: DealOffer) => void }) {
  const press = useLongPress(onHold);
  const holdCls = "select-none [-webkit-touch-callout:none]";
  if (m.fromMe)
    return (
      <div {...press} className={`animate-fade-up flex flex-col items-end ${holdCls}`}>
        {m.deal && <div className="mb-1 w-[85%] max-w-sm"><DealSummary deal={{ ...m.deal, note: "" }} compact /></div>}
        {m.gif && <div className="mb-1"><GifView id={m.gif} size="md" /></div>}
        {m.imageId && <MediaImage id={m.imageId} alt="Photo you sent" className="mb-1 max-h-80 w-auto max-w-[80%] rounded-[14px]" fallback={<span className="mb-1 rounded-[14px] border border-line px-3 py-2 text-[13px] text-muted">Photo saved on another device</span>} />}
        {m.body && <p className="bg-aurora max-w-[80%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] px-4 py-2.5 text-[15px] text-on-accent">{m.body}</p>}
        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">{saved && <><SavedMark /> ·</>}<CheckCheck className="h-3.5 w-3.5 text-gain" /> Sent · {timeAgo(m.at)}</span>
      </div>
    );
  return (
    <div {...press} className={`flex items-end gap-2 ${holdCls}`}>
      <span className="mb-2 shrink-0"><LevelAvatar level={level} name={name} tone={tone} size="xs" square={square} /></span>
      <div className="max-w-[85%]">
        {m.body && <p className="whitespace-pre-wrap break-words rounded-[18px] rounded-bl-[6px] border border-line bg-surface px-4 py-2.5 text-[15px]">{m.body}</p>}
        {m.matches && <MatchesCard handles={m.matches} />}
        {m.deal && (
          <div className="mt-1.5 w-[min(22rem,80vw)]">
            <DealSummary deal={m.deal} />
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              <button onClick={() => onReply("accept", m.deal!)} className="press h-9 rounded-full bg-signal text-[12px] font-bold text-on-signal">Accept</button>
              <button onClick={() => onReply("counter", m.deal!)} className="press h-9 rounded-full border border-line bg-surface text-[12px] font-bold">Counter</button>
              <button onClick={() => onReply("decline", m.deal!)} className="press h-9 rounded-full border border-line bg-surface text-[12px] font-bold text-danger">Decline</button>
            </div>
          </div>
        )}
        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">{timeAgo(m.at)}{saved && <> · <SavedMark /></>}</span>
      </div>
    </div>
  );
}

export default function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { all, send, folders, moveThread } = useThreads();
  const thread = all.find((t) => t.id === id);
  const levelOf = useLevelOf();
  const { update, readThreads, toggle, session, blockedProfiles, programs, contracts } = useStore();
  const [held, setHeld] = useState<ViewMessage | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkProgram, setLinkProgram] = useState("");
  const { toast, confirm } = useFeedback();
  const [body, setBody] = useState("");
  const [gif, setGif] = useState<string | undefined>();
  const [photo, setPhoto] = useState<string | undefined>();
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [deal, setDeal] = useState<DealDraft>(() => emptyDeal(thread?.dealType));
  const [dealErrors, setDealErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLFormElement>(null);
  const [composerH, setComposerH] = useState(0);
  const [kb, setKb] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const count = thread?.messages.length ?? 0;

  useEffect(() => {
    if (thread && !readThreads.includes(id)) update((s) => ({ ...s, readThreads: [...s.readThreads, id] }));
  }, [id, thread, readThreads, update]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [count]);

  // Measure the composer so the message list can leave room for it on phones.
  const haveThread = !!thread;
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setComposerH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [haveThread]);

  // Follow the on-screen keyboard: the visible viewport shrinks when it opens.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setKb(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const keyboardOpen = kb > 0;
  useEffect(() => {
    if (keyboardOpen) endRef.current?.scrollIntoView({ block: "end" });
  }, [keyboardOpen]);

  if (!thread) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Conversation" back="/inbox" />
        <div className="border-y border-line">
          <EmptyState icon={<MessageCircleOff className="h-5 w-5" />} title="We couldn't find this conversation" body="It may have been deleted. Go back to your messages to start a new one." action={<ButtonLink href="/inbox" variant="soft">Back to Messages</ButtonLink>} />
        </div>
      </div>
    );
  }
  const p = thread.profile;
  const pLevel = levelOf(p.handle);
  const folder = folders.find((f) => f.id === thread.folder);
  const blocked = blockedProfiles.includes(p.handle);
  const isBusiness = session?.role === "business";
  const myPrograms = programs.filter((pr) => pr.ownerHandle === session?.handle && pr.status === "active");
  const affiliateUrl = (programId: string) => `${SITE.url}/u/${session?.handle ?? ""}?program=${encodeURIComponent(programId)}&ref=${encodeURIComponent(p.handle)}`;

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const text = body.trim();
    if (!text && !gif && !photo) {
      setError("Type a message first.");
      inputRef.current?.focus();
      return;
    }
    if (text.length > MAX) return setError(`Messages can be up to ${MAX} characters. Yours has ${text.length}.`);
    send(id, { body: text, gif, imageId: photo });
    setBody("");
    setGif(undefined);
    setPhoto(undefined);
    setError("");
    inputRef.current?.focus();
  }

  function sendOffer(e: React.FormEvent) {
    e.preventDefault();
    const r = checkDeal(deal, { currency: session?.currency });
    setDealErrors(r.errors);
    if (!r.offer) return;
    send(id, { body: r.offer.note, deal: r.offer });
    setOfferOpen(false);
    toast("Offer sent! 🤝");
  }

  function reply(kind: "accept" | "counter" | "decline", d: DealOffer) {
    if (kind === "accept") {
      send(id, { body: `I'm in! ✅ Happy to go ahead with the ${earningShort(d.type).toLowerCase()} offer. What are the next steps?`, gif: "deal" });
      toast("You accepted the offer 🎉");
    } else if (kind === "decline") {
      send(id, { body: "Thank you so much for thinking of me! This one isn't the right fit right now, but I'd love to stay in touch. 🙏" });
      toast("Declined politely", "info");
    } else {
      setDeal({ type: d.type, budgetMin: d.budgetMin?.toString() ?? "", budgetMax: d.budgetMax?.toString() ?? "", deliverables: d.deliverables.length ? d.deliverables : emptyDeal().deliverables, note: "" });
      setOfferOpen(true);
    }
  }

  async function trash() {
    setMenuOpen(false);
    if (thread!.trashed) {
      toggle("trashedThreads", id);
      toast("Conversation restored");
      return;
    }
    if (!(await confirm({ title: "Move this conversation to Trash?", body: "You can restore it from Trash later.", confirmLabel: "Move to Trash", danger: true }))) return;
    toggle("trashedThreads", id);
    toast("Moved to Trash", "info");
  }

  async function block() {
    setMenuOpen(false);
    if (blocked) {
      toggle("blockedProfiles", p.handle);
      toast(`${p.name} is unblocked`, "info");
      return;
    }
    if (!(await confirm({ title: `Block ${p.name}?`, body: "You won't be able to message each other until you unblock them. They won't be told.", confirmLabel: "Block", danger: true }))) return;
    toggle("blockedProfiles", p.handle);
    toast(`${p.name} is blocked`, "info");
  }

  function openAffiliate() {
    setMenuOpen(false);
    setLinkProgram(myPrograms[0]?.id ?? "");
    setLinkOpen(true);
  }

  function sendAffiliate() {
    const prog = myPrograms.find((pr) => pr.id === linkProgram);
    if (!prog) return;
    send(id, { body: `Here's your affiliate link for ${prog.name} 🔗\n${affiliateUrl(prog.id)}` });
    setLinkOpen(false);
    toast("Affiliate link sent 🔗");
  }

  async function copyAffiliate() {
    if (!linkProgram) return;
    try {
      await navigator.clipboard.writeText(affiliateUrl(linkProgram));
      toast("Link copied");
    } catch {
      toast("We couldn't copy the link. Please copy it by hand.", "error");
    }
  }

  const savedIds = new Set(contracts.filter((c) => c.threadId === id).map((c) => c.messageId));

  function saveContract(m: ViewMessage) {
    setHeld(null);
    if (savedIds.has(m.id)) {
      update((s) => ({ ...s, contracts: s.contracts.filter((c) => !(c.threadId === id && c.messageId === m.id)) }));
      toast("Removed from Contracts", "info");
      return;
    }
    update((s) => ({
      ...s,
      contracts: [
        { id: uid("ct"), threadId: id, messageId: m.id, withName: p.name, withHandle: p.handle, fromMe: m.fromMe, body: m.body, imageId: m.imageId, deal: m.deal, messageAt: m.at, savedAt: new Date().toISOString() },
        ...s.contracts,
      ],
    }));
    toast("Saved to Contracts 📄");
  }

  async function copyText(m: ViewMessage) {
    setHeld(null);
    try {
      await navigator.clipboard.writeText(m.body);
      toast("Copied");
    } catch {
      toast("We couldn't copy that message.", "error");
    }
  }

  function moveTo(folderId: string) {
    moveThread(id, folderId);
    setMoveOpen(false);
    toast(`Moved to ${folders.find((f) => f.id === folderId)?.label ?? "folder"}`);
  }

  function star() {
    setMenuOpen(false);
    toggle("starredThreads", id);
    toast(thread!.starred ? "Removed from Starred" : "Starred! Find it in Starred.", thread!.starred ? "info" : "success");
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col">
      <PageHeader
        title={p.name}
        back={folder ? folderHref(folder.id) : "/inbox"}
        action={
          <div className="flex items-center gap-1">
            {thread.sample && <SampleTag className="mr-1" />}
            <div ref={menuRef} className="relative">
              <button onClick={() => setMenuOpen((o) => !o)} aria-haspopup="menu" aria-expanded={menuOpen} className="press grid h-10 w-10 place-items-center rounded-full hover:bg-elevated" aria-label="Conversation options" title="Options">
                <Menu className="h-5 w-5" />
              </button>
              {menuOpen && (
                <div role="menu" className="animate-scale-in absolute right-0 top-full z-50 mt-1 w-56 origin-top-right overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-xl">
                  <button role="menuitem" onClick={star} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium hover:bg-canvas">
                    <Star className={`h-4 w-4 ${thread.starred ? "fill-signal text-signal" : ""}`} /> {thread.starred ? "Remove star" : "Star"}
                  </button>
                  {!p.system && (
                    <button role="menuitem" onClick={() => { setMenuOpen(false); setMoveOpen(true); }} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium hover:bg-canvas">
                      <FolderInput className="h-4 w-4" /> Move to folder
                    </button>
                  )}
                  {!thread.pinned && (
                    <button role="menuitem" onClick={trash} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium hover:bg-canvas">
                      {thread.trashed ? <><ArchiveRestore className="h-4 w-4" /> Restore from Trash</> : <><Trash2 className="h-4 w-4" /> Delete</>}
                    </button>
                  )}
                  {!p.system && (
                    <button role="menuitem" onClick={block} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium hover:bg-canvas text-danger">
                      <Ban className="h-4 w-4" /> {blocked ? "Unblock" : "Block"}
                    </button>
                  )}
                  {isBusiness && !p.system && (
                    <button role="menuitem" onClick={openAffiliate} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm font-medium hover:bg-canvas border-t border-line">
                      <Link2 className="h-4 w-4" /> Create affiliate link
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        }
      />
      {blocked && <p className="mb-3 border-l-2 border-danger py-1 pl-3 text-sm text-muted">You blocked {p.name}. Unblock them from the menu to send messages again.</p>}
      {thread.trashed && <p className="mb-3 border-l-2 border-signal py-1 pl-3 text-sm text-muted">This conversation is in Trash. Open the menu above to restore it.</p>}
      <div className="flex min-h-[60dvh] flex-col">
        <Link href={p.system ? "#" : `/u/${p.handle}`} className="group mb-4 flex flex-col items-center text-center">
          <LevelAvatar level={pLevel} name={p.name} tone={p.tone} size="lg" square={p.kind === "business"} ring={thread.pinned} />
          <p className="mt-2 flex items-center gap-1 text-sm font-semibold group-hover:underline">{p.name} {p.verified && <VerifiedMark />}</p>
          <p className="text-xs text-muted">@{p.handle} · {p.niche}</p>
          <span className="mt-1.5 flex flex-wrap justify-center gap-1">
            {folder && <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-muted">{thread.pinned && <Pin className="h-3 w-3" />}{folder.label} folder</span>}
          </span>
        </Link>
        <div className="flex-1 space-y-3" aria-live="polite">
          {thread.messages.map((m) => <Bubble key={m.id} m={m} level={pLevel} name={p.name} tone={p.tone} square={p.kind === "business"} saved={savedIds.has(m.id)} onHold={() => setHeld(m)} onReply={reply} />)}
        </div>
        <div className="md:hidden" style={{ height: composerH }} aria-hidden="true" />
        <div ref={endRef} />
        {blocked ? (
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center md:sticky md:bottom-4 md:mt-3 md:rounded-[24px] md:border md:py-3">
            <p className="text-sm text-muted">You can't message {p.name} while they're blocked.</p>
            <button type="button" onClick={block} className="mt-1 text-sm font-semibold text-brand-700 hover:underline">Unblock</button>
          </div>
        ) : (
        <form ref={composerRef} onSubmit={submit} className="fixed inset-x-0 bottom-[var(--kb,0px)] z-40 border-t border-line bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:sticky md:bottom-4 md:z-auto md:mt-3 md:border-0 md:bg-transparent md:px-0 md:pb-0 md:pt-0" style={{ "--kb": `${kb}px` } as React.CSSProperties} noValidate>
          {photo && (
            <div className="relative mb-2 inline-block">
              <MediaImage id={photo} alt="Photo to send" className="h-28 w-auto rounded-[18px]" />
              <button type="button" onClick={() => { void deleteMedia(photo); setPhoto(undefined); }} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white" aria-label="Remove photo"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          {gif && (
            <div className="relative mb-2 inline-block">
              <GifView id={gif} size="sm" />
              <button type="button" onClick={() => setGif(undefined)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white" aria-label="Remove GIF"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          <div className="flex items-end gap-1.5 rounded-[24px] border border-line bg-surface p-1 transition-colors focus-within:border-brand-400">
            {!p.system && (
              <button type="button" onClick={() => setOfferOpen(true)} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-elevated hover:text-ink" aria-label="Send a deal offer" title="Send a deal offer">
                <Handshake className="h-5 w-5" />
              </button>
            )}
            <button type="button" onClick={() => setGifOpen(true)} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-elevated hover:text-ink" aria-label="Add a GIF" title="GIF">
              <Sticker className="h-5 w-5" />
            </button>
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setPhotoBusy(true);
                try {
                  if (photo) void deleteMedia(photo);
                  setPhoto(await storePhoto(file));
                  setGif(undefined);
                } catch (err) {
                  toast(err instanceof Error ? err.message : "We couldn't use that photo.", "error");
                } finally {
                  setPhotoBusy(false);
                }
              }}
            />
            <button type="button" onClick={() => photoRef.current?.click()} disabled={photoBusy} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-elevated hover:text-ink disabled:opacity-50" aria-label="Add a photo" title="Photo">
              {photoBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </button>
            <label htmlFor="msg" className="sr-only">Write a message to {p.name}</label>
            <textarea
              ref={inputRef}
              id="msg"
              rows={1}
              value={body}
              onChange={(e) => { setBody(e.target.value); if (error) setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
              placeholder="Message…"
              aria-invalid={!!error}
              aria-describedby={error ? "msg-err" : undefined}
              className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15px] outline-none [field-sizing:content]"
            />
            <button type="submit" className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-signal text-on-signal" aria-label="Send">
              <SendHorizontal className="h-5 w-5" />
            </button>
          </div>
          {error && <p id="msg-err" role="alert" className="mt-1 px-3 text-[12px] text-danger">{error}</p>}
        </form>
        )}
      </div>

      <Sheet open={!!held} onClose={() => setHeld(null)} title="Message">
        {held && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-line bg-canvas p-3 text-[14px]">
              <p className="mb-1 text-[12px] text-muted">{held.fromMe ? "You" : p.name} · {new Date(held.at).toLocaleString("en-US", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
              {held.imageId && <MediaImage id={held.imageId} alt="Photo in this message" className="mb-2 max-h-40 w-auto rounded-xl" />}
              {held.deal && <div className="mb-2"><DealSummary deal={held.deal} compact /></div>}
              {held.body && <p className="line-clamp-4 whitespace-pre-wrap">{held.body}</p>}
            </div>
            <Button className="w-full" variant={savedIds.has(held.id) ? "secondary" : "primary"} onClick={() => saveContract(held)}>
              <FileSignature className="h-4 w-4" /> {savedIds.has(held.id) ? "Remove from contracts" : "Save to contracts"}
            </Button>
            {held.body && (
              <Button className="w-full" variant="secondary" onClick={() => void copyText(held)}>
                <Copy className="h-4 w-4" /> Copy text
              </Button>
            )}
            <p className="text-center text-[12px] text-muted">Saved contracts are in Profile → Contracts, with the date and {p.name}&apos;s name.</p>
          </div>
        )}
      </Sheet>
      <Sheet open={moveOpen} onClose={() => setMoveOpen(false)} title="Move to folder">
        <ul className="space-y-2">
          {folders.filter(movableFolder).map((f) => (
            <li key={f.id}>
              <button onClick={() => moveTo(f.id)} disabled={f.id === thread.folder} className="press flex h-12 w-full items-center gap-3 rounded-xl border border-line px-4 text-left text-[15px] font-semibold hover:bg-elevated disabled:border-brand-400 disabled:bg-brand-50 disabled:text-brand-700 dark:disabled:bg-elevated">
                <span className="flex-1">{f.label}</span>
                {f.id === thread.folder && <span className="text-[12px] font-medium">Here now</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] text-muted">New offers go to the folder for their type automatically. You can always move a conversation.</p>
      </Sheet>
      <GifPicker open={gifOpen} onClose={() => setGifOpen(false)} onPick={setGif} />
      <Sheet open={linkOpen} onClose={() => setLinkOpen(false)} title={`Affiliate link for ${p.name}`}>
        {myPrograms.length === 0 ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-muted">You need an active affiliate program first. Create one, then come back to send {p.name} their link.</p>
            <ButtonLink href="/affiliates/new" className="w-full">Create a program</ButtonLink>
          </div>
        ) : (
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-[13px] font-medium">Which program?</legend>
              {myPrograms.map((pr) => (
                <label key={pr.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${linkProgram === pr.id ? "border-brand-400 bg-brand-50" : "border-line"}`}>
                  <input type="radio" name="aff-program" value={pr.id} checked={linkProgram === pr.id} onChange={() => setLinkProgram(pr.id)} className="accent-brand-600" />
                  <span className="text-sm font-semibold">{pr.name}</span>
                </label>
              ))}
            </fieldset>
            {linkProgram && <p className="break-all rounded-xl bg-elevated px-3 py-2 text-[12px] text-muted">{affiliateUrl(linkProgram)}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={copyAffiliate}><Copy className="h-4 w-4" /> Copy</Button>
              <Button type="button" onClick={sendAffiliate}><SendHorizontal className="h-4 w-4" /> Send in chat</Button>
            </div>
          </div>
        )}
      </Sheet>
      <Sheet open={offerOpen} onClose={() => setOfferOpen(false)} title={`Deal offer to ${p.name}`}>
        <form onSubmit={sendOffer} noValidate className="space-y-5">
          <DealFields draft={deal} onChange={setDeal} errors={dealErrors} currency={session?.currency} />
          <div className="sticky bottom-0 -mx-5 grid grid-cols-2 gap-2 border-t border-line bg-surface px-5 py-3">
            <Button type="button" variant="secondary" onClick={() => setOfferOpen(false)}>Cancel</Button>
            <Button type="submit"><Handshake className="h-4 w-4" /> Send offer</Button>
          </div>
        </form>
      </Sheet>
    </div>
  );
}
