"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, FileSignature, MessageCircle, Search, Trash2 } from "lucide-react";
import { Avatar } from "@/components/art";
import { DealSummary } from "@/components/deal-form";
import { useFeedback } from "@/components/feedback";
import { MediaImage } from "@/components/image-slot";
import { EmptyState, PageHeader } from "@/components/ui";
import { profileByHandle } from "@/lib/sample-data";
import { useStore } from "@/lib/store";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

/** Messages and screenshots saved from DMs: hold a message in a chat → Save to contracts. */
export default function Contracts() {
  const { contracts, update } = useStore();
  const { toast, confirm } = useFeedback();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const list = [...contracts]
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    .filter((c) => !needle || [c.withName, c.withHandle, c.body].some((s) => s.toLowerCase().includes(needle)));

  async function remove(id: string, name: string) {
    if (!(await confirm({ title: "Remove this contract?", body: `It stays in your chat with ${name}. Only this saved copy is removed.`, confirmLabel: "Remove", danger: true }))) return;
    update((s) => ({ ...s, contracts: s.contracts.filter((c) => c.id !== id) }));
    toast("Removed from Contracts", "info");
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Contracts" back="/profile" lede="Agreements from your DMs. In any chat, press and hold a message or screenshot and tap “Save to contracts”." />

      {contracts.length > 3 && (
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <label htmlFor="ct-q" className="sr-only">Search contracts</label>
          <input id="ct-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or words" className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-[15px] outline-none focus:border-brand-400" />
        </div>
      )}

      {list.length === 0 ? (
        <div className="border-y border-line">
          <EmptyState
            icon={<FileSignature className="h-5 w-5" />}
            title={needle ? "No contracts match your search" : "No contracts yet"}
            body={needle ? "Try another name or word." : "When you agree on a deal in a DM, press and hold that message (or a screenshot of the contract) and tap “Save to contracts”. It's kept here with the date and the other person's name."}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((c) => {
            const p = profileByHandle(c.withHandle);
            return (
              <li key={c.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
                <div className="flex items-center gap-3">
                  <Avatar name={c.withName} tone={p?.tone ?? "mint"} square={p?.kind === "business"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.withName}</p>
                    <p className="text-[12px] text-muted">
                      <span className="font-medium text-ink">{when(c.messageAt)}</span> · {c.fromMe ? "sent by you" : `sent by ${c.withName}`}
                    </p>
                  </div>
                  <button onClick={() => void remove(c.id, c.withName)} className="press grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-elevated hover:text-danger" aria-label={`Remove contract with ${c.withName}`} title="Remove">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 space-y-2 border-t border-line pt-3">
                  {c.imageId && <MediaImage id={c.imageId} alt={`Screenshot saved from your chat with ${c.withName}`} className="max-h-96 w-auto rounded-xl" fallback={<span className="block rounded-xl border border-line px-3 py-2 text-[13px] text-muted">Screenshot saved on another device</span>} />}
                  {c.deal && <DealSummary deal={c.deal} compact />}
                  {c.body && <p className="whitespace-pre-wrap break-words text-[15px]">{c.body}</p>}
                </div>
                <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
                  <span>Saved {when(c.savedAt)}</span>
                  <Link href={`/inbox/${c.threadId}`} className="press inline-flex h-8 items-center gap-1 rounded-full border border-line px-3 font-semibold text-ink hover:bg-elevated">
                    <MessageCircle className="h-3.5 w-3.5" /> Open chat
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/saved" className="link-draw mx-auto mt-8 flex w-fit items-center gap-1.5 text-[13px] text-muted">
        <Bookmark className="h-3.5 w-3.5" /> Saved posts and starred people
      </Link>
    </div>
  );
}
