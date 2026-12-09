"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { Button, Sheet } from "@/components/ui";
import { useFeedback } from "@/components/feedback";
import { CATEGORY_LABEL, REPORT_REASONS, type ModCategory } from "@/lib/moderation";
import { reviewPost } from "@/lib/review";
import { useStore } from "@/lib/store";
import { uid } from "@/lib/format";
import type { FeedPost } from "./post-card";

/**
 * Report a post: pick a reason, the server reviews the post right away, and a
 * post that breaks the rules is removed. The result comes as a notification.
 */
export function ReportSheet({ post, open, onClose }: { post: FeedPost; open: boolean; onClose: () => void }) {
  const { reportedPosts, update } = useStore();
  const { toast } = useFeedback();
  const [reason, setReason] = useState<ModCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const already = reportedPosts.includes(post.id);

  async function submit() {
    if (!reason || busy) return;
    setBusy(true);
    const r = await reviewPost(post, "report", CATEGORY_LABEL[reason]);
    const at = new Date().toISOString();
    const who = `@${post.authorHandle}`;
    update((s) => {
      const notice =
        r.status === "removed"
          ? `The post by ${who} you reported was removed for ${CATEGORY_LABEL[r.category].toLowerCase()}. Thank you for keeping Money Machine safe.`
          : r.status === "kept"
            ? `We reviewed the post by ${who} you reported. It doesn't break our rules, so it stays up, but we've hidden it from your feed.`
            : `Thanks for reporting the post by ${who}. We've hidden it from your feed and it will be reviewed.`;
      return {
        ...s,
        reportedPosts: [...s.reportedPosts, post.id],
        // Removed for everyone when it breaks the rules; otherwise just hidden for the person who reported it.
        removedPosts: s.removedPosts.includes(post.id) ? s.removedPosts : [...s.removedPosts, post.id],
        notices: [{ id: uid("ntc"), text: notice, at, href: "/guidelines" }, ...s.notices],
      };
    });
    setBusy(false);
    onClose();
    toast(r.status === "removed" ? "Post removed. It broke our rules." : "Thanks, we've hidden it from your feed.", r.status === "removed" ? "success" : "info");
  }

  return (
    <Sheet open={open} onClose={() => !busy && onClose()} title="Report post">
      {already ? (
        <p className="text-[15px] text-muted">You already reported this post.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-[14px] text-muted">What&apos;s wrong with this post? We review it straight away and remove it if it breaks our <Link href="/guidelines" className="link-draw font-medium text-ink">community rules</Link>. The person isn&apos;t told who reported them.</p>
          <ul className="space-y-1.5" role="radiogroup" aria-label="Reason">
            {REPORT_REASONS.map((c) => (
              <li key={c}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={reason === c}
                  onClick={() => setReason(c)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-[15px] font-medium transition-colors ${reason === c ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10" : "border-line hover:bg-elevated"}`}
                >
                  {CATEGORY_LABEL[c]}
                  {reason === c && <Check className="h-4 w-4 text-brand-700" />}
                </button>
              </li>
            ))}
          </ul>
          <Button className="w-full" size="lg" disabled={!reason || busy} onClick={() => void submit()}>
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Checking the post…</> : <><ShieldCheck className="h-4 w-4" /> Report</>}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
