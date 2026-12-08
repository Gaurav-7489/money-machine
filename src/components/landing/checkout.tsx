"use client";

import { useEffect, useState } from "react";
import { Gift, Loader2, Lock } from "lucide-react";
import type { Stripe } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { Button } from "@/components/ui";
import { PLANS, yearlySaving, type Billing, type Side } from "@/lib/plans";

/** Price card with a Monthly / 1 year switch; Stripe's checkout (cards, Apple Pay, Google Pay) opens right here. */
export function Checkout({ side }: { side: Side }) {
  const plan = PLANS[side];
  const [billing, setBilling] = useState<Billing>("monthly");
  const [state, setState] = useState<{ status: "idle" | "loading" } | { status: "ready"; secret: string; stripe: Promise<Stripe | null> } | { status: "error"; message: string }>({ status: "idle" });
  const yearly = billing === "yearly";
  const [ref, setRef] = useState("");

  // An invite link (/?ref=CODE) fills in the friend's code, and it's remembered on this device.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("ref");
    const code = (fromUrl ?? window.localStorage.getItem("mm.ref") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
    if (fromUrl && code) window.localStorage.setItem("mm.ref", code);
    if (code) setRef(code);
  }, []);

  async function start() {
    setState({ status: "loading" });
    try {
      const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ side, billing, ref: ref || undefined }) });
      const data = (await res.json().catch(() => ({}))) as { clientSecret?: string; error?: string };
      if (!res.ok || !data.clientSecret || !key) {
        setState({ status: "error", message: res.status === 503 || !key ? "Payments aren't switched on yet. Please check back very soon." : data.error ?? "We couldn't start checkout. Please try again." });
        return;
      }
      setState({ status: "ready", secret: data.clientSecret, stripe: loadStripe(key) });
    } catch {
      setState({ status: "error", message: "We couldn't reach checkout. Check your connection and try again." });
    }
  }

  function choose(b: Billing) {
    if (state.status === "ready" || state.status === "loading") return;
    setBilling(b);
    setState({ status: "idle" });
  }

  return (
    <section id="join" aria-label="Join Money Machine" className="scroll-mt-20 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-lift)]">
      <div className="bg-gradient-to-br from-brand-600 to-brand-500 px-6 py-7 text-center text-white dark:from-brand-800 dark:to-brand-700">
        <p className="text-[13px] font-semibold uppercase tracking-widest text-white/80">{plan.label}</p>
        <div role="radiogroup" aria-label="How often to pay" className="mx-auto mt-4 grid w-64 grid-cols-2 rounded-full bg-white/15 p-1">
          {(["monthly", "yearly"] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={billing === b}
              onClick={() => choose(b)}
              disabled={state.status === "ready" || state.status === "loading"}
              className={`press h-9 rounded-full text-[14px] font-bold ${billing === b ? "bg-white text-brand-700" : "text-white/90"}`}
            >
              {b === "monthly" ? "Monthly" : "1 year"}
            </button>
          ))}
        </div>
        {yearly ? (
          <>
            <p className="mt-4 flex items-baseline justify-center gap-2">
              <span className="text-6xl font-bold tracking-tight">${plan.yearly}</span>
              <span className="text-lg font-medium text-white/90">/ year</span>
            </p>
            <p className="mt-2 text-lg font-semibold">Save ${yearlySaving(side)} vs monthly</p>
            <p className="mt-1 text-[14px] text-white/85">One payment for 12 months. Cancel anytime.</p>
          </>
        ) : (
          <>
            <p className="mt-4 flex items-baseline justify-center gap-2">
              <span className="text-6xl font-bold tracking-tight">${plan.firstMonth}</span>
              <span className="text-lg font-medium text-white/90">first month</span>
            </p>
            <p className="mt-2 text-lg font-semibold">then ${plan.monthly}/month</p>
            <p className="mt-1 text-[14px] text-white/85">Cancel anytime.</p>
          </>
        )}
      </div>

      <div className="p-5">
        {state.status === "ready" ? (
          <EmbeddedCheckoutProvider stripe={state.stripe} options={{ clientSecret: state.secret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        ) : (
          <>
            <label className="mb-3 block">
              <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium"><Gift className="h-3.5 w-3.5 text-brand-600" /> Have a code? <span className="font-normal text-muted">(invite or promo, optional)</span></span>
              <input
                value={ref}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
                  setRef(v);
                  if (v) window.localStorage.setItem("mm.ref", v);
                  else window.localStorage.removeItem("mm.ref");
                  if (state.status === "error") setState({ status: "idle" });
                }}
                placeholder="e.g. K7M2QXP"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 font-mono text-[15px] tracking-widest outline-none focus:border-brand-400"
              />
            </label>
            <Button size="lg" className="w-full" onClick={start} disabled={state.status === "loading"}>
              {state.status === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…</> : yearly ? <>Get 1 year for ${plan.yearly}</> : <>Start for ${plan.firstMonth}</>}
            </Button>
            {state.status === "error" && <p role="alert" className="mt-3 text-center text-[13px] text-danger">{state.message}</p>}
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-muted">
              <Lock className="h-3.5 w-3.5 shrink-0" /> Secure payment by Stripe. Apple Pay, Google Pay or card.
            </p>
          </>
        )}
        <p className="mt-3 text-center text-[12px] text-muted">
          {yearly
            ? `$${plan.yearly} today, then $${plan.yearly} every year until you cancel. You can cancel at any time.`
            : `$${plan.firstMonth} today, then $${plan.monthly} every month until you cancel. You can cancel at any time.`}
        </p>
      </div>
    </section>
  );
}
