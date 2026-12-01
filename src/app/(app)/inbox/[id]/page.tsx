"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { ArchiveRestore, Ban, Check, CheckCheck, Handshake, ImagePlus, Link2, Loader2, Menu, MessageCircleOff, Pin, SendHorizontal, Star, Sticker, Trash2, X } from "lucide-react";
import { MediaImage, storePhoto } from "@/components/image-slot";
import { deleteMedia } from "@/lib/media";
import { Avatar, VerifiedMark } from "@/components/art";
import { DealFields, DealSummary, checkDeal, emptyDeal, type DealDraft } from "@/components/deal-form";
import { GifPicker, GifView } from "@/components/feed/gifs";
import { useFeedback } from "@/components/feedback";
import { Button, ButtonLink, EmptyState, Field, PageHeader, SampleTag, Sheet, inputCls, selectCls } from "@/components/ui";
import { earningShort } from "@/lib/catalog";
import { timeAgo, uid } from "@/lib/format";
import { profileByHandle } from "@/lib/sample-data";
import { usePrograms } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { folderHref, useThreads, type ViewMessage } from "@/lib/threads";
import type { DealOffer } from "@/lib/types";

const MAX = 2000;

function MatchesCard({ handles }: { handles: string[] }) {
  const { startThread, send, all } = useThreads();
  const { session } = useStore();
  const router = useRouter();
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
              <Avatar name={p.name} tone={p.tone} square={p.kind === "business"} />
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

function Bubble({ m, name, tone, square, onReply }: { m: ViewMessage; name: string; tone: Parameters<typeof Avatar>[0]["tone"]; square: boolean; onReply: (kind: "accept" | "counter" | "decline", deal: DealOffer) => void }) {
  if (m.fromMe)
    return (
      <div className="animate-fade-up flex flex-col items-end">
        {m.deal && <div className="mb-1 w-[85%] max-w-sm"><DealSummary deal={{ ...m.deal, note: "" }} compact /></div>}
        {m.gif && <div className="mb-1"><GifView id={m.gif} size="md" /></div>}
        {m.imageId && <MediaImage id={m.imageId} alt="Photo you sent" className="mb-1 max-h-80 w-auto max-w-[80%] rounded-[14px]" fallback={<span className="mb-1 rounded-[14px] border border-line px-3 py-2 text-[13px] text-muted">Photo saved on another device</span>} />}
        {m.body && <p className="bg-aurora max-w-[80%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-[6px] px-4 py-2.5 text-[15px] text-on-accent">{m.body}</p>}
        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted"><CheckCheck className="h-3.5 w-3.5 text-gain" /> Sent · {timeAgo(m.at)}</span>
      </div>
    );
  return (
    <div className="flex items-end gap-2">
      <Avatar name={name} tone={tone} size="xs" square={square} />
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
        <span className="mt-0.5 block text-[11px] text-muted">{timeAgo(m.at)}</span>
      </div>
    </div>
  );
}

function ThreadMenu({ items }: { items: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="press grid h-10 w-10 place-items-center rounded-full hover:bg-elevated" aria-label="Conversation options" title="Options">
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <ul role="menu" className="animate-fade-up absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-xl">
          {items.map((it) => (
            <li key={it.label} role="none">
              <button role="menuitem" onClick={() => { setOpen(false); it.onClick(); }} className={`flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] font-medium hover:bg-elevated ${it.danger ? "text-danger" : ""}`}>
                {it.icon} {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Lets a business make a tracking link for this creator and send it in the chat. */
function AffiliateLinkSheet({ open, onClose, creatorHandle, creatorName, onSend }: { open: boolean; onClose: () => void; creatorHandle: string; creatorName: string; onSend: (text: string) => void }) {
  const { session, update } = useStore();
  const programs = usePrograms().filter((x) => !x.sample && x.ownerHandle === session?.handle && x.status !== "closed");
  const [programId, setProgramId] = useState("");
  const [destination, setDestination] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const program = programs.find((x) => x.id === programId) ?? programs[0];

  function create(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    let url: URL | null = null;
    try {
      url = new URL(destination.trim());
      if (url.protocol !== "https:" && url.protocol !== "http:") url = null;
    } catch {
      url = null;
    }
    if (!url) errs.destination = "Paste the full product or store link, starting with https://";
    if (!program) errs.program = "Pick a program.";
    setErrors(errs);
    if (!url || !program) return;
    const code = `${creatorHandle.replace(/[^a-z0-9]/gi, "").slice(0, 10).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    url.searchParams.set("ref", code);
    url.searchParams.set("utm_source", "moneymachine");
    url.searchParams.set("utm_medium", "affiliate");
    const link = url.toString();
    update((s) => ({ ...s, affiliateLinks: [...s.affiliateLinks, { id: uid("aff"), programId: program.id, creatorHandle, destination: link, code, createdAt: new Date().toISOString() }] }));
    onSend(`Here's your affiliate link for ${program.name} 🔗\n${link}\n\nYour code: ${code}. Every sale made through this link is tracked to you.`);
    setDestination("");
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Affiliate link for ${creatorName}`}>
      {programs.length === 0 ? (
        <div className="space-y-4 text-sm">
          <p className="text-muted">Create an affiliate program first. It sets what you pay per sale, then you can make links for creators from here.</p>
          <ButtonLink href="/affiliates/new">Create a program</ButtonLink>
        </div>
      ) : (
        <form onSubmit={create} noValidate className="space-y-4">
          <Field label="Program" error={errors.program}>
            <select value={program?.id ?? ""} onChange={(e) => setProgramId(e.target.value)} className={selectCls}>
                {programs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="Product or store link" hint="The page the creator's followers land on." error={errors.destination}>
            <input type="url" inputMode="url" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="https://yourstore.com/product" className={inputCls} />
          </Field>
          <p className="text-[13px] text-muted">We add a referral code for {creatorName} to the link and send it in this chat.</p>
          <Button type="submit" className="w-full"><Link2 className="h-4 w-4" /> Create and send link</Button>
        </form>
      )}
    </Sheet>
  );
}

export default function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { all, send, folders } = useThreads();
  const thread = all.find((t) => t.id === id);
  const { update, readThreads, toggle, session, blockedProfiles } = useStore();
  const { toast, confirm } = useFeedback();
  const [body, setBody] = useState("");
  const [gif, setGif] = useState<string | undefined>();
  const [photo, setPhoto] = useState<string | undefined>();
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [deal, setDeal] = useState<DealDraft>(() => emptyDeal(thread?.dealType));
  const [dealErrors, setDealErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLElement>(null);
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
  const folder = folders.find((f) => f.id === thread.folder);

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
      send(id, { body: `I'm in! ✅ Happy to go ahead with the ${earningShort(d.type).toLowerCase()} offer. What are the next steps?` });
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
    if (thread!.trashed) {
      toggle("trashedThreads", id);
      toast("Conversation restored");
      return;
    }
    if (!(await confirm({ title: "Move this conversation to Trash?", body: "You can restore it from Trash later.", confirmLabel: "Move to Trash", danger: true }))) return;
    toggle("trashedThreads", id);
    toast("Moved to Trash", "info");
  }

  function star() {
    toggle("starredThreads", id);
    toast(thread!.starred ? "Removed from Starred" : "Starred! Find it in Starred.", thread!.starred ? "info" : "success");
  }

  const blocked = blockedProfiles.includes(p.handle);
  async function block() {
    if (blocked) {
      toggle("blockedProfiles", p.handle);
      toast(`Unblocked ${p.name}`);
      return;
    }
    if (!(await confirm({ title: `Block ${p.name}?`, body: "They won't be able to message you, and you won't be able to message them until you unblock.", confirmLabel: "Block", danger: true }))) return;
    toggle("blockedProfiles", p.handle);
    toast(`Blocked ${p.name}`, "info");
  }

  const menuItems = [
    { label: thread.starred ? "Remove star" : "Star", icon: <Star className={`h-5 w-5 ${thread.starred ? "fill-signal text-signal" : ""}`} />, onClick: star },
    ...(session?.role === "business" && !p.system && p.kind !== "business" ? [{ label: "Create affiliate link", icon: <Link2 className="h-5 w-5" />, onClick: () => setLinkOpen(true) }] : []),
    ...(!p.system ? [{ label: blocked ? "Unblock" : "Block", icon: <Ban className="h-5 w-5" />, onClick: block, danger: !blocked }] : []),
    ...(!thread.pinned ? [{ label: thread.trashed ? "Restore" : "Delete", icon: thread.trashed ? <ArchiveRestore className="h-5 w-5" /> : <Trash2 className="h-5 w-5" />, onClick: trash, danger: !thread.trashed }] : []),
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col">
      <PageHeader
        title={p.name}
        back={folder ? folderHref(folder.id) : "/inbox"}
        action={
          <div className="flex items-center gap-1">
            {thread.sample && <SampleTag className="mr-1" />}
            <ThreadMenu items={menuItems} />
          </div>
        }
      />
      {thread.trashed && <p className="mb-3 border-l-2 border-signal py-1 pl-3 text-sm text-muted">This conversation is in Trash. Open the menu above and tap Restore to move it back.</p>}
      <div className="flex min-h-[60dvh] flex-col">
        <Link href={p.system ? "#" : `/u/${p.handle}`} className="group mb-4 flex flex-col items-center text-center">
          <Avatar name={p.name} tone={p.tone} size="lg" square={p.kind === "business"} ring={thread.pinned} />
          <p className="mt-2 flex items-center gap-1 text-sm font-semibold group-hover:underline">{p.name} {p.verified && <VerifiedMark />}</p>
          <p className="text-xs text-muted">@{p.handle} · {p.niche}</p>
          <span className="mt-1.5 flex flex-wrap justify-center gap-1">
            {folder && <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-muted">{thread.pinned && <Pin className="h-3 w-3" />}{folder.label} folder</span>}
          </span>
        </Link>
        <div className="flex-1 space-y-3" aria-live="polite">
          {thread.messages.map((m) => <Bubble key={m.id} m={m} name={p.name} tone={p.tone} square={p.kind === "business"} onReply={reply} />)}
        </div>
        <div className="md:hidden" style={{ height: composerH }} aria-hidden="true" />
        <div ref={endRef} />
        {blocked ? (
          <div ref={composerRef as React.RefObject<HTMLDivElement>} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center text-sm md:sticky md:bottom-4 md:mt-3 md:rounded-2xl md:border">
            <p className="text-muted">You blocked {p.name}. You can&apos;t message each other.</p>
            <button onClick={block} className="press mt-1 h-10 rounded-full px-4 font-semibold text-brand-700">Unblock</button>
          </div>
        ) : (
        <form ref={composerRef as React.RefObject<HTMLFormElement>} onSubmit={submit} className="fixed inset-x-0 bottom-[var(--kb,0px)] z-40 border-t border-line bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:sticky md:bottom-4 md:z-auto md:mt-3 md:border-0 md:bg-transparent md:px-0 md:pb-0 md:pt-0" style={{ "--kb": `${kb}px` } as React.CSSProperties} noValidate>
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

      <AffiliateLinkSheet open={linkOpen} onClose={() => setLinkOpen(false)} creatorHandle={p.handle} creatorName={p.name} onSend={(text) => { send(id, { body: text }); toast("Affiliate link sent 🔗"); }} />
      <GifPicker open={gifOpen} onClose={() => setGifOpen(false)} onPick={setGif} />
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
