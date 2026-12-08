"use client";

import { useState } from "react";
import { Check, CreditCard, ShieldCheck, Unplug } from "lucide-react";
import { Button, Field, inputCls, selectCls } from "./ui";
import type { Session } from "@/lib/types";

export const GATEWAYS = ["Razorpay", "Stripe", "PayPal", "Cashfree", "PayU", "Paytm", "Square", "Other"] as const;

function InstagramLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#fdb132" />
          <stop offset="45%" stopColor="#e1306c" />
          <stop offset="100%" stopColor="#833ab4" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="url(#ig-grad)" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="url(#ig-grad)" strokeWidth="2.2" />
      <circle cx="17.4" cy="6.6" r="1.3" fill="#e1306c" />
    </svg>
  );
}

function YouTubeLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="1.5" y="5" width="21" height="14" rx="4" fill="#ff0000" />
      <path d="M10 9l5.2 3L10 15z" fill="#ffffff" />
    </svg>
  );
}

/** A link field with a brand logo that springs in once the link is valid-looking. */
/** Monthly views from the connected accounts (only those that shared views). */
export function viewsFrom(accounts: Session["socialAccounts"]): number | undefined {
  const list = [accounts?.instagram, accounts?.youtube].filter((a) => a?.views !== undefined);
  return list.length ? list.reduce((t, a) => t + a!.views!, 0) : undefined;
}

/**
 * Creators: connect Instagram and YouTube by logging in to each one. Nothing
 * to paste: the button opens the platform's own login, then comes back here.
 */
export function SocialConnect({ value, onDisconnect, onBeforeConnect }: { value: Session["socialAccounts"]; onDisconnect: (p: "instagram" | "youtube") => void; onBeforeConnect?: () => void }) {
  const rows = [
    { id: "instagram" as const, name: "Instagram", logo: <InstagramLogo className="h-6 w-6" /> },
    { id: "youtube" as const, name: "YouTube", logo: <YouTubeLogo className="h-6 w-6" /> },
  ];
  return (
    <div className="space-y-2.5">
      {rows.map((r) => {
        const acc = value?.[r.id];
        return (
          <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-elevated">{r.logo}</span>
            <span className="min-w-0 flex-1 text-[14px]">
              <span className="block font-semibold">{r.name}</span>
              <span className="block truncate text-[12px] text-muted">{acc ? <><Check className="mr-0.5 inline h-3.5 w-3.5 text-gain" />Connected as {acc.account}</> : "Not connected"}</span>
            </span>
            {acc ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => onDisconnect(r.id)}><Unplug className="h-4 w-4" /> Disconnect</Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onBeforeConnect?.();
                  // let the saved profile reach this device's storage before leaving
                  setTimeout(() => window.location.assign(`/api/social/${r.id}`), 80);
                }}
              >
                Connect
              </Button>
            )}
          </div>
        );
      })}
      <p className="text-[12px] text-muted">You log in on Instagram or YouTube itself. We only read your account name and views; we never see your password or post for you.</p>
    </div>
  );
}

/**
 * Businesses: connect a payment gateway so sales can be tracked and badges
 * verified. Only the provider and the key's last 4 characters are kept;
 * the full key is never saved in this preview.
 */
export function PaymentGatewayConnect({ value, onChange }: { value: Session["paymentGateway"]; onChange: (v: Session["paymentGateway"]) => void }) {
  const [provider, setProvider] = useState<string>(GATEWAYS[0]);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-line p-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700"><ShieldCheck className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 text-[14px]">
          <span className="block font-semibold">{value.provider} connected</span>
          <span className="block text-[12px] text-muted">Key ending in {value.keyHint}</span>
        </span>
        <Button type="button" variant="secondary" size="sm" onClick={() => onChange(undefined)}><Unplug className="h-4 w-4" /> Disconnect</Button>
      </div>
    );
  }

  function connect() {
    const k = key.trim();
    if (k.length < 8) return setError("Paste your full API key (at least 8 characters).");
    setError("");
    onChange({ provider, keyHint: k.slice(-4), connectedAt: new Date().toISOString() });
    setKey("");
  }

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-[13px] text-muted">
        <CreditCard className="mt-0.5 h-4 w-4 shrink-0" />
        Connect the payment gateway you sell with. We use it to track your sales and growth, and to give you badges you really earned.
      </p>
      <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
        <Field label="Gateway">
          <select className={selectCls} value={provider} onChange={(e) => setProvider(e.target.value)}>
            {GATEWAYS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="API key" error={error}>
          <input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} className={inputCls} placeholder="Paste your API key" value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); connect(); } }} aria-invalid={!!error} />
        </Field>
      </div>
      <Button type="button" variant="soft" onClick={connect} disabled={!key.trim()}><ShieldCheck className="h-4 w-4" /> Connect</Button>
      <p className="text-[12px] text-muted">We never show or keep your full key, only the last 4 characters.</p>
    </div>
  );
}
