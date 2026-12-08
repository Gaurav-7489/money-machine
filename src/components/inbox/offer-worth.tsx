"use client";

import { Eye, EyeOff } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/lib/store";

/** "Approx: $X worth of offers" for creators, with a button to hide or show the amount. */
export function OfferWorth({ amount, className = "" }: { amount: number; className?: string }) {
  const { hideOfferWorth, update } = useStore();
  const hidden = hideOfferWorth;
  return (
    <div className={`inline-flex items-center gap-1 rounded-2xl border border-brand-300/70 bg-brand-50/70 py-1.5 pl-3.5 pr-1 dark:bg-elevated ${className}`}>
      <p className="text-[13px] leading-tight">
        <span className="text-muted">Approx: </span>
        <span className="font-bold tabular-nums text-brand-700 dark:text-brand-300" aria-label={hidden ? "Amount hidden" : undefined}>{hidden ? "$ • • • •" : formatMoney(amount)}</span>
        <span className="text-muted"> worth of offers</span>
      </p>
      <button
        type="button"
        onClick={() => update((s) => ({ ...s, hideOfferWorth: !s.hideOfferWorth }))}
        className="press grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
        aria-label={hidden ? "Show the amount" : "Hide the amount"}
        aria-pressed={hidden}
        title={hidden ? "Show amount" : "Hide amount"}
      >
        {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
