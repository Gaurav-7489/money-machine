"use client";

import Link from "next/link";
import { ChevronRight, Lock, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { BadgeAvatar, ProfileHero, useMyLevel } from "@/components/level-badge";
import { previewLevelUp } from "@/components/level-up";
import { LEVEL_AMOUNTS, TIERS, frameArt, tierOf } from "@/lib/levels";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/lib/store";

const usd = (v: number) => formatMoney(v, "USD");

export default function Badges() {
  const { session, update } = useStore();
  const { level, next, toNext, progress, total, hidden } = useMyLevel();
  if (!session) return null;
  const isBiz = session.role === "business";
  const verb = isBiz ? "spent" : "earned";

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Badges" back="/profile" />

      <ProfileHero level={level} className="rounded-[22px] px-4 pb-6 pt-8">
        <div className="flex flex-col items-center text-center">
          <BadgeAvatar level={level} name={session.displayName} tone={isBiz ? "violet" : "rose"} square={isBiz} photoId={session.avatarId} className={level ? "w-56" : ""} />
          <p className={`mt-3 text-[13px] ${level ? "text-white/75" : "text-muted"}`}>{level ? `${tierOf(level).name} · ${tierOf(level).motto}` : "No badge yet"}</p>
          <p className="font-display mt-0.5 text-xl font-semibold">{level ? `Level ${level}` : "Level 1 starts at $5,000"}</p>
          <p className={`mt-1 text-[14px] ${level ? "text-white/75" : "text-muted"}`}>
            {usd(total)} {verb} through Money Machine{next ? ` · ${usd(toNext)} to Level ${next}` : " · Top level reached"}
          </p>
          {next && (
            <div className={`mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full ${level ? "bg-white/20" : "bg-elevated"}`} role="progressbar" aria-label={`Progress to Level ${next}`} aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full origin-left rounded-full bg-signal animate-[grow-x_0.9s_var(--ease-out-expo)_both]" style={{ width: `${Math.max(3, progress * 100)}%` }} />
            </div>
          )}
        </div>
      </ProfileHero>

      <button type="button" onClick={() => previewLevelUp(Math.max(level, 1))} className="press mt-4 w-full rounded-2xl border border-line p-3 text-[14px] font-semibold hover:border-brand-300">
        ✨ Preview the level-up celebration
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={!hidden}
        onClick={() => update((s) => ({ ...s, hideBadge: !s.hideBadge }))}
        className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-line p-4 text-left hover:border-brand-300"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Show my badge</span>
          <span className="block text-[13px] text-muted">{hidden ? "Off: your profile shows just your photo, with no level or tier colours." : "On: your level and badge show when people open your profile."}</span>
        </span>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${hidden ? "bg-line" : "bg-brand-600"}`} aria-hidden="true">
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] ${hidden ? "left-1" : "left-6"}`} />
        </span>
      </button>

      {isBiz && !session.paymentGateway && (
        <Link href="/profile" className="mt-6 flex items-center gap-3 rounded-2xl border border-line p-4 text-[14px] hover:border-brand-300">
          <ShieldCheck className="h-5 w-5 shrink-0 text-brand-700" />
          <span className="flex-1">Connect your payment gateway so your spending is tracked and your level is verified.</span>
          <ChevronRight className="h-4 w-4 text-muted" />
        </Link>
      )}

      <p className="mt-6 text-[14px] text-muted">
        Levels are cumulative lifetime amounts: total money {isBiz ? "spent (business owners)" : "earned (content creators)"} through Money Machine. Your badge and level show when someone opens your profile, with your photo in the middle of the badge. In the feed, from Diamond a light runs across your posts once, and Ethereal posts get the royal banner.
      </p>

      <div className="mt-6 overflow-hidden rounded-[22px] bg-[#0b0a12] p-4 text-white md:p-6">
        {TIERS.map((t) => (
          <section key={t.id} className="mb-6 last:mb-0" aria-label={`${t.name} levels`}>
            <h2 className="mb-3 flex items-baseline justify-between text-[13px] font-semibold uppercase tracking-[0.14em] text-white/80">
              {t.name} <span className="font-normal normal-case tracking-normal text-white/50">{t.motto}</span>
            </h2>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {Array.from({ length: t.to - t.from + 1 }, (_, i) => t.from + i).map((n) => {
                const reached = level >= n;
                const current = level === n;
                return (
                  <li key={n} className={`relative flex flex-col items-center rounded-2xl p-2 text-center ${current ? "bg-white/10 ring-1 ring-amber-300/70" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={frameArt(n)} alt={`Level ${n} badge`} loading="lazy" className={`aspect-square w-full max-w-[120px] object-contain ${reached ? "" : "opacity-55 saturate-50"}`} />
                    <p className="mt-1 text-[12px] font-extrabold tracking-wide">LEVEL {n}</p>
                    <p className="text-[12px] tabular-nums text-white/70">{usd(LEVEL_AMOUNTS[n - 1]!)}</p>
                    {!reached && <Lock className="absolute right-2 top-2 h-3.5 w-3.5 text-white/45" aria-label="Not reached yet" />}
                    {current && <span className="mt-1 rounded-full bg-amber-300 px-2 py-px text-[10px] font-bold text-black">YOU</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
