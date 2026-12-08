"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Check, Copy, CreditCard, Gift, Loader2, Share2, Sparkles, UserPlus } from "lucide-react";
import { useFeedback } from "@/components/feedback";
import { Button, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { PLANS, yearlySaving, type Side } from "@/lib/plans";
import { useStore } from "@/lib/store";
import { formatMoney } from "@/lib/format";
import { offerWorth, useThreads } from "@/lib/threads";
import type { ReferralView } from "@/lib/referral";
import type { SubscriptionView } from "@/app/api/subscription/route";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

type Load = { state: "loading" } | { state: "none" } | { state: "off" } | { state: "error"; message: string } | { state: "ok"; sub: SubscriptionView };

function statusText(s: SubscriptionView): { label: string; tone: string } {
  if (s.cancelAtPeriodEnd && s.periodEnd) return { label: `Ends ${day(s.periodEnd)}`, tone: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200" };
  if (s.status === "trialing") return { label: "First month", tone: "bg-brand-50 text-brand-700 dark:bg-elevated dark:text-brand-300" };
  if (s.status === "active") return { label: "Active", tone: "bg-brand-50 text-brand-700 dark:bg-elevated dark:text-brand-300" };
  if (s.status === "past_due") return { label: "Payment failed", tone: "bg-rose-100 text-danger dark:bg-rose-500/20" };
  if (s.status === "canceled") return { label: "Cancelled", tone: "bg-elevated text-muted" };
  return { label: "Pending", tone: "bg-elevated text-muted" };
}

export default function SubscriptionPage() {
  const { checkoutSessionId, session, ready } = useStore();
  const { toast, confirm } = useFeedback();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [busy, setBusy] = useState<"" | "cancel" | "resume" | "yearly">("");
  const { all } = useThreads();
  const worth = offerWorth(all);

  const fetchSub = useCallback(async () => {
    if (!checkoutSessionId) return setLoad({ state: "none" });
    setLoad({ state: "loading" });
    try {
      const res = await fetch(`/api/subscription?id=${encodeURIComponent(checkoutSessionId)}`, { cache: "no-store" });
      if (res.status === 503) return setLoad({ state: "off" });
      if (res.status === 404) return setLoad({ state: "none" });
      const json = (await res.json()) as SubscriptionView & { error?: string };
      if (!res.ok) return setLoad({ state: "error", message: json.error ?? "We couldn't load your subscription." });
      setLoad({ state: "ok", sub: json });
    } catch {
      setLoad({ state: "error", message: "We couldn't reach the server. Check your connection and try again." });
    }
  }, [checkoutSessionId]);

  useEffect(() => {
    if (ready) void fetchSub();
  }, [ready, fetchSub]);

  // From the "Get next month for free" notification: jump to the invite card once it's loaded.
  useEffect(() => {
    if (load.state === "ok" && window.location.hash === "#refer") document.getElementById("refer")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [load.state]);

  async function act(action: "cancel" | "resume" | "yearly") {
    if (load.state !== "ok") return;
    const plan = PLANS[load.sub.side];
    if (action === "cancel") {
      const access = load.sub.periodEnd ? `You keep full access until ${day(load.sub.periodEnd)}. After that you won't be charged again.` : "You won't be charged again.";
      const offers = session?.role === "creator" && worth > 0 ? `You have ${formatMoney(worth)} worth of offers in your DMs. ` : "";
      if (!(await confirm({ title: "Are you sure?", body: `${offers}${access}`, confirmLabel: "Cancel subscription", cancelLabel: "Keep my offers", danger: true }))) return;
    }
    if (action === "yearly" && !(await confirm({ title: `Switch to 1 year for $${plan.yearly}?`, body: `$${plan.yearly} is charged today${load.sub.status === "active" ? ", with credit for the unused part of this month" : ""}. Then it renews once a year. You save $${yearlySaving(load.sub.side)} compared with paying monthly.`, confirmLabel: `Pay $${plan.yearly}` }))) return;
    setBusy(action);
    try {
      const res = await fetch("/api/subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: checkoutSessionId, action }) });
      const json = (await res.json()) as SubscriptionView & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "We couldn't change your subscription.");
      setLoad({ state: "ok", sub: json });
      toast(action === "cancel" ? "Subscription cancelled. You keep access until the end of the period." : action === "resume" ? "Great, your subscription continues 🎉" : "You're on the yearly plan now 🎉", action === "cancel" ? "info" : "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "We couldn't change your subscription.", "error");
    } finally {
      setBusy("");
    }
  }

  const side: Side = session?.role === "business" ? "business" : "creator";

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Subscription" back="/profile" />

      {load.state === "loading" ? (
        <div className="space-y-3" aria-label="Loading subscription">
          <div className="skeleton h-40 rounded-[var(--radius-card)]" />
          <div className="skeleton h-24 rounded-[var(--radius-card)]" />
        </div>
      ) : load.state === "ok" ? (
        <>
          <Details sub={load.sub} busy={busy} onAct={act} />
          {load.sub.referral && load.sub.status !== "canceled" && <Referral r={load.sub.referral} />}
        </>
      ) : (
        <div className="space-y-4">
        <div className="border-y border-line">
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title={load.state === "off" ? "Payments aren't switched on yet" : load.state === "error" ? "Something went wrong" : "No subscription on this device"}
            body={
              load.state === "error"
                ? load.message
                : load.state === "off"
                  ? "Your plan details will show here once payments are live."
                  : `Membership is $${PLANS[side].firstMonth} for the first month, then $${PLANS[side].monthly}/month, or $${PLANS[side].yearly} for a year. If you paid on another device, open Money Machine there.`
            }
            action={load.state === "error" ? <Button variant="soft" onClick={() => void fetchSub()}>Try again</Button> : load.state === "none" ? <ButtonLink href={`/?as=${side}#join`}>See plans</ButtonLink> : undefined}
          />
        </div>
        <ReferralSteps />
        </div>
      )}
    </div>
  );
}

function Details({ sub, busy, onAct }: { sub: SubscriptionView; busy: string; onAct: (a: "cancel" | "resume" | "yearly") => void }) {
  const plan = PLANS[sub.side];
  const st = statusText(sub);
  const live = sub.status !== "canceled";
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-widest text-muted">{plan.label}</p>
            <p className="mt-1 text-2xl font-bold">{sub.billing === "yearly" ? `$${plan.yearly} / year` : `$${plan.monthly} / month`}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${st.tone}`}>{st.label}</span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line">
          <div className="bg-surface p-3.5">
            <dt className="text-[12px] text-muted">Months with us</dt>
            <dd className="font-display mt-0.5 text-2xl tabular-nums">{sub.months}</dd>
          </div>
          <div className="bg-surface p-3.5">
            <dt className="text-[12px] text-muted">Paid so far</dt>
            <dd className="font-display mt-0.5 text-2xl tabular-nums">${sub.paid}</dd>
          </div>
          <div className="bg-surface p-3.5">
            <dt className="text-[12px] text-muted">{sub.cancelAtPeriodEnd || !live ? "Access until" : "Next payment"}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold">{sub.periodEnd ? day(sub.periodEnd) : "—"}</dd>
          </div>
          <div className="bg-surface p-3.5">
            <dt className="text-[12px] text-muted">{sub.cancelAtPeriodEnd || !live ? "Next payment" : "Amount"}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold">{sub.cancelAtPeriodEnd || !live ? "None" : `$${sub.amount}`}</dd>
          </div>
        </dl>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
          <CalendarClock className="h-3.5 w-3.5" /> Member since {day(sub.startedAt)}
        </p>
      </section>

      {live && sub.billing === "monthly" && !sub.cancelAtPeriodEnd && (
        <section className="rounded-[var(--radius-card)] border border-brand-300 bg-brand-50/60 p-5 dark:bg-elevated">
          <p className="flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-brand-600" /> Upgrade to 1 year</p>
          <p className="mt-1 text-sm text-muted">${plan.yearly} for 12 months instead of ${plan.monthly * 12}. Save ${yearlySaving(sub.side)}.</p>
          <Button className="mt-3 w-full" onClick={() => onAct("yearly")} disabled={!!busy}>
            {busy === "yearly" ? spin : null} Switch to yearly · ${plan.yearly}
          </Button>
        </section>
      )}

      {live &&
        (sub.cancelAtPeriodEnd ? (
          <Button variant="secondary" className="w-full" onClick={() => onAct("resume")} disabled={!!busy}>
            {busy === "resume" ? spin : null} Keep my subscription
          </Button>
        ) : (
          <button type="button" onClick={() => onAct("cancel")} disabled={!!busy} className="press mx-auto flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-danger disabled:opacity-50">
            {busy === "cancel" ? spin : null} Cancel subscription
          </button>
        ))}
    </div>
  );
}

/** How "next month free" works, in three steps. */
function ReferralSteps({ done = 0 }: { done?: number }) {
  const steps = ["Share your invite code with 2 friends", "They put it in at checkout and pay $1 to join", "Your next month is free, automatically"];
  return (
    <ol className="space-y-2">
      {steps.map((t, i) => (
        <li key={t} className="flex items-center gap-3 text-[14px]">
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${i < done ? "bg-brand-600 text-white" : "border border-line bg-surface"}`}>{i < done ? <Check className="h-4 w-4" /> : i + 1}</span>
          <span>{t}</span>
        </li>
      ))}
    </ol>
  );
}

/** "Get next month free": the member's code, share buttons and who has joined. */
function Referral({ r }: { r: ReferralView }) {
  const { toast } = useFeedback();
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/?ref=${r.code}`;
  // Oldest first: people beyond the completed rounds count toward the next free month.
  const oldest = [...r.joined].reverse();
  const round = oldest.length - r.earned * r.needed;
  const shown = r.pending && round === 0 ? oldest.slice(-r.needed) : oldest.slice(oldest.length - round);
  const progress = shown.length;
  const slots = Array.from({ length: r.needed }, (_, i) => shown[i] ?? null);
  const text = `Join me on Money Machine 💸 Use my invite code ${r.code} at checkout: ${link}`;

  async function copy(v: string, msg: string) {
    try {
      await navigator.clipboard.writeText(v);
      toast(msg);
    } catch {
      toast("We couldn't copy. Please copy it by hand.", "error");
    }
  }
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Money Machine", text, url: link });
      } catch {
        /* closed */
      }
    } else void copy(text, "Invite copied. Paste it to your friends!");
  }

  return (
    <section id="refer" className="mt-4 scroll-mt-24 overflow-hidden rounded-[var(--radius-card)] border border-brand-300 bg-surface shadow-[var(--shadow-card)]">
      <div className="bg-gradient-to-br from-brand-600 to-brand-500 px-5 py-5 text-white dark:from-brand-800 dark:to-brand-700">
        <p className="flex items-center gap-2 text-lg font-bold"><Gift className="h-5 w-5" /> Get next month for free</p>
        <p className="mt-1 text-[14px] text-white/90">Invite {r.needed} friends. When they join with your code and pay $1, your next month is free.</p>
      </div>
      <div className="space-y-5 p-5">
        {r.pending && (
          <p className="rounded-2xl bg-brand-50 px-4 py-3 text-[14px] font-semibold text-brand-800 dark:bg-elevated dark:text-brand-300">🎉 You did it! Your next month is free. It's taken off your next payment automatically.</p>
        )}
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-widest text-muted">Your invite code</p>
          <div className="mt-1.5 flex items-center gap-2">
            <p className="flex-1 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/60 py-3 text-center font-mono text-2xl font-bold tracking-[0.3em] dark:bg-elevated">{r.code}</p>
            <button onClick={() => void copy(r.code, "Code copied")} className="press grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-line hover:bg-elevated" aria-label="Copy code"><Copy className="h-5 w-5" /></button>
          </div>
          <Button className="mt-3 w-full" onClick={() => void share()}><Share2 className="h-4 w-4" /> Share invite link</Button>
        </div>

        <div>
          <p className="mb-2 flex items-baseline justify-between text-[14px]">
            <span className="font-semibold">Friends joined</span>
            <span className="font-bold tabular-nums">{progress} / {r.needed}</span>
          </p>
          <ul className="space-y-2">
            {slots.map((p, i) => (
              <li key={i} className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${p ? "border-brand-300 bg-brand-50/50 dark:bg-elevated" : "border-dashed border-line"}`}>
                <span className={`grid h-9 w-9 place-items-center rounded-full ${p ? "bg-brand-600 text-white" : "bg-elevated text-muted"}`}>{p ? <Check className="h-5 w-5" /> : <UserPlus className="h-4 w-4" />}</span>
                <span className="flex-1 text-[14px]">{p ? <><span className="font-semibold">{p.name}</span> <span className="text-muted">joined and paid · {day(p.at)}</span></> : <span className="text-muted">Waiting for friend {i + 1}…</span>}</span>
              </li>
            ))}
          </ul>
          {r.earned > 0 && <p className="mt-2 text-[12px] text-muted">{r.earned} free {r.earned === 1 ? "month" : "months"} earned so far. Invite 2 more for another.</p>}
        </div>

        <ReferralSteps done={progress >= r.needed ? 3 : progress > 0 ? 1 : 0} />
      </div>
    </section>
  );
}
