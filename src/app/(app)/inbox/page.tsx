"use client";

import { TabIndicator } from "@/components/motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Heart, Inbox as InboxIcon, Menu, PenSquare, Search, Send, Star, Trash2, X } from "lucide-react";
import { ThreadList, folderIcon } from "@/components/inbox/thread-list";
import { OfferWorth } from "@/components/inbox/offer-worth";
import { Avatar } from "@/components/art";
import { useFeedback } from "@/components/feedback";
import { Button, EmptyState, SampleTag, Sheet } from "@/components/ui";
import { SEARCHABLE_PROFILES } from "@/lib/sample-data";
import { useStore } from "@/lib/store";
import { BOXES, folderIdFromSlug, folderSlug, offerWorth, useThreads, type Box } from "@/lib/threads";

function NewMessage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { startThread } = useThreads();
  const router = useRouter();
  const [q, setQ] = useState("");
  const list = SEARCHABLE_PROFILES.filter((p) => !q || [p.name, p.handle, p.niche].some((s) => s.toLowerCase().includes(q.toLowerCase())));
  return (
    <Sheet open={open} onClose={onClose} title="New message">
      <label htmlFor="nm-q" className="mb-1.5 block text-[13px] font-medium">Who do you want to message?</label>
      <input id="nm-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name, e.g. FitLife" className="mb-3 h-11 w-full rounded-full border border-line bg-surface px-4 text-[15px] outline-none focus:border-brand-400" />
      <ul className="divide-y divide-line">
        {list.map((p) => (
          <li key={p.handle}>
            <button
              onClick={() => {
                const id = startThread(p.handle);
                onClose();
                router.push(`/inbox/${id}`);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-elevated"
            >
              <Avatar name={p.name} tone={p.tone} square={p.kind === "business"} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-muted">@{p.handle} · {p.kind === "business" ? "Brand" : "Creator"}</span>
              </span>
              <SampleTag />
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-6 text-center text-sm text-muted">No one matches “{q}”.</li>}
      </ul>
    </Sheet>
  );
}

const BOX_ICON: Record<Exclude<Box, "all">, typeof Send> = { sent: Send, friends: Heart, starred: Star, trash: Trash2 };

/** ☰ menu: Sent, Friends, Starred and Trash. */
function BoxMenu({ box, counts, onPick }: { box: Box; counts: Record<Box, number>; onPick: (b: Box) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const inBox = box !== "all";
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More: Sent, Friends, Starred, Trash"
        title="Sent, Friends, Starred, Trash"
        className={`press relative grid h-11 w-11 place-items-center rounded-full border ${inBox ? "border-brand-400 bg-brand-50 text-brand-700 dark:bg-elevated" : "border-line bg-surface hover:bg-elevated"}`}
      >
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div role="menu" aria-label="Messages" className="animate-scale-in absolute right-0 top-full z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-line bg-surface py-1.5 shadow-xl">
          {BOXES.filter((b) => b.id !== "all").map((b) => {
            const Icon = BOX_ICON[b.id as Exclude<Box, "all">];
            const n = counts[b.id];
            return (
              <button
                key={b.id}
                role="menuitemradio"
                aria-checked={box === b.id}
                onClick={() => { setOpen(false); onPick(b.id); }}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-medium hover:bg-canvas ${box === b.id ? "text-brand-700 dark:text-brand-300" : ""}`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span className="flex-1">{b.label}</span>
                {n > 0 && <span className="text-[13px] tabular-nums text-muted">{n}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function InboxInner() {
  const params = useSearchParams();
  const router = useRouter();
  const boxParam = params.get("box") as Box | null;
  const box: Box = BOXES.some((b) => b.id === boxParam) ? boxParam! : "all";
  const { select, folders, all } = useThreads();
  const { toast, confirm } = useFeedback();
  const { update, session } = useStore();
  const [q, setQ] = useState("");
  const [composing, setComposing] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const meta = BOXES.find((b) => b.id === box)!;
  const isCreator = session?.role === "creator";

  // ?f=<folder> (and the old ?folder=<id>) picks the folder tab; General by default.
  const folderParam = params.get("f") ?? params.get("folder");
  const wanted = folderParam ? folderIdFromSlug(folderParam) : "general";
  const folder = folders.find((f) => f.id === wanted) ?? folders[0]!;

  // Keep the open folder's tab in view on narrow screens.
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [folder.id, box]);

  const needle = q.trim().toLowerCase();
  const matches = (t: (typeof all)[number]) => !needle || [t.profile.name, t.profile.handle, t.preview].some((s) => s.toLowerCase().includes(needle));
  const inFolder = all.filter((t) => t.folder === folder.id && !t.trashed);
  const list = box === "all" ? (needle ? select("all", null).filter(matches) : inFolder) : select(box, null).filter(matches);
  const unread = inFolder.filter((t) => t.unread).length;
  const counts = Object.fromEntries(BOXES.map((b) => [b.id, select(b.id, null).length])) as Record<Box, number>;

  function openFolder(id: string) {
    setQ("");
    router.replace(`/inbox?f=${folderSlug(id)}`, { scroll: false });
  }
  function openBox(b: Box) {
    router.replace(b === "all" ? `/inbox?f=${folderSlug(folder.id)}` : `/inbox?box=${b}&f=${folderSlug(folder.id)}`, { scroll: false });
  }

  async function emptyTrash() {
    const ids = select("trash", null).map((t) => t.id);
    if (!ids.length) return;
    if (!(await confirm({ title: "Empty Trash?", body: `${ids.length} conversation${ids.length === 1 ? "" : "s"} will be removed for good.`, confirmLabel: "Empty Trash", danger: true }))) return;
    update((s) => ({
      ...s,
      deletedThreads: [...s.deletedThreads, ...ids],
      trashedThreads: s.trashedThreads.filter((x) => !ids.includes(x)),
      starredThreads: s.starredThreads.filter((x) => !ids.includes(x)),
      messages: s.messages.filter((m) => !ids.includes(m.threadId)),
      threads: s.threads.filter((t) => !ids.includes(t.id)),
    }));
    toast("Trash emptied", "info");
  }

  const FolderIcon = folderIcon(folder);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center gap-2">
        <h1 className="flex-1 text-xl font-bold tracking-tight">Messages</h1>
        <BoxMenu box={box} counts={counts} onPick={openBox} />
        <Button onClick={() => setComposing(true)} aria-label="New message"><PenSquare className="h-4 w-4" /> <span className="max-sm:hidden">New</span></Button>
      </div>

      <div ref={tabsRef} role="tablist" aria-label="Folders" className="no-scrollbar -mx-4 mb-5 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex shrink-0 gap-1 rounded-full border border-line p-1">
          {folders.map((f) => {
            const active = box === "all" && f.id === folder.id;
            const n = all.filter((t) => t.folder === f.id && !t.trashed && t.unread).length;
            return (
              <button
                key={f.id}
                role="tab"
                aria-selected={active}
                onClick={() => openFolder(f.id)}
                className={`press relative isolate h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold ${active ? "text-on-primary" : "text-muted hover:text-ink"}`}
              >
                {active && <TabIndicator group="dm-folder" variant="pill" />}
                {f.label}
                {n > 0 && <span className={`ml-1.5 text-[11px] tabular-nums ${active ? "opacity-75" : "text-ink"}`}>{n}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <label htmlFor="inbox-q" className="sr-only">Search messages</label>
        <input id="inbox-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all messages" className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-[15px] outline-none focus:border-brand-400" />
      </div>

      {box !== "all" ? (
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 text-[17px] font-bold">{meta.label}</h2>
          {box === "trash" && list.length > 0 && <button onClick={emptyTrash} className="press rounded-full px-3 py-1.5 text-[13px] font-semibold text-danger hover:bg-elevated">Empty Trash</button>}
          <button onClick={() => openBox("all")} className="press inline-flex h-9 items-center gap-1 rounded-full border border-line px-3 text-[13px] font-semibold hover:bg-elevated" aria-label="Close and go back to folders">
            <X className="h-4 w-4" /> Close
          </button>
        </div>
      ) : (
        !needle && (
          <section aria-label={`${folder.label} folder`} className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 text-[17px] font-bold"><FolderIcon className="h-[18px] w-[18px] text-muted" /> {folder.label}</h2>
              <p className="text-[13px] tabular-nums text-muted">
                {inFolder.length} {inFolder.length === 1 ? "DM" : "DMs"}
                {unread > 0 && <> · <span className="font-semibold text-ink">{unread} unread</span></>}
              </p>
            </div>
            {isCreator && <OfferWorth amount={offerWorth(inFolder)} />}
          </section>
        )
      )}

      {list.length === 0 ? (
        <div className="border-y border-line">
          <EmptyState
            icon={box === "trash" ? <Trash2 className="h-5 w-5" /> : box === "starred" ? <Star className="h-5 w-5" /> : <InboxIcon className="h-5 w-5" />}
            title={needle ? "No conversations match your search" : box === "all" ? `Nothing in ${folder.label} yet` : meta.empty.title}
            body={needle ? "Try another name or word." : box === "all" ? (folder.kind === "deal" ? `When someone sends you a ${folder.label.toLowerCase()} offer, it lands here.` : "New conversations for this folder will appear here.") : meta.empty.body}
          />
        </div>
      ) : (
        <ThreadList list={list} folders={folders} showFolder={box !== "all" || !!needle} inTrash={box === "trash"} />
      )}
      {box === "trash" && list.length > 0 && <p className="mt-3 text-center text-[13px] text-muted">Conversations in Trash can be restored.</p>}
      <NewMessage open={composing} onClose={() => setComposing(false)} />
    </div>
  );
}

export default function Inbox() {
  return (
    <Suspense>
      <InboxInner />
    </Suspense>
  );
}
