"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "./art";
import type { Tone } from "@/lib/sample-data";
import { profileByHandle } from "@/lib/sample-data";
import { levelArt, levelFor, levelProgress, lifetimeTotal, tierOf } from "@/lib/levels";
import { useStore } from "@/lib/store";

/** The badge level of any account: yours from your tracked money, sample profiles from their sample level. */
export function useLevelOf(): (handle: string) => number {
  const { session, records } = useStore();
  const mine = session ? levelFor(lifetimeTotal(session.role, records)) : 0;
  return (handle: string) => (session && handle === session.handle ? mine : profileByHandle(handle)?.sampleLevel ?? 0);
}

const tierClass = (level: number) => `lvl-${tierOf(level).id}`;
export const isSweepTier = (level: number) => level >= 16;
export const isEtherealTier = (level: number) => level >= 26;

/** Plays the light run-through once, the first time the element scrolls into view. */
export function Sweep({ level, className = "", children }: { level: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"wait" | "run">("wait");
  useEffect(() => {
    const el = ref.current;
    if (!el || !isSweepTier(level)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState("run");
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [level]);
  if (!isSweepTier(level)) return <div className={className}>{children}</div>;
  return (
    <div ref={ref} data-swept={state} className={`lvl-sweep ${tierClass(level)} ${className}`}>
      {children}
    </div>
  );
}

const CHIP = { xs: "text-[8px] px-1 -bottom-1.5", sm: "text-[9px] px-1.5 -bottom-1.5", md: "text-[10px] px-1.5 -bottom-2", lg: "text-[11px] px-2 -bottom-2", xl: "text-[13px] px-2.5 -bottom-2.5" };

/**
 * A profile photo with its badge level: a ring in the tier's colour and the
 * level under it. The photo shrinks a little to sit inside the ring.
 */
export function LevelAvatar({
  level,
  name,
  tone,
  size = "sm",
  square,
  photoId,
  ring,
}: {
  level: number;
  name: string;
  tone?: Tone;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  square?: boolean;
  photoId?: string;
  ring?: boolean;
}) {
  if (level <= 0) return <Avatar name={name} tone={tone} size={size} square={square} photoId={photoId} ring={ring} />;
  const tier = tierOf(level);
  return (
    <span className={`relative inline-flex shrink-0 ${tierClass(level)}`} title={`Level ${level} · ${tier.name}`}>
      <span className={`lvl-ring inline-flex ${square ? "!rounded-[14px]" : ""}`}>
        <span className={`inline-flex rounded-[inherit] bg-surface p-[1.5px] ${square ? "rounded-xl" : "rounded-full"}`}>
          <Avatar name={name} tone={tone} size={size} square={square} photoId={photoId} />
        </span>
      </span>
      <span className={`lvl-chip absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full py-px font-extrabold leading-tight tracking-wide shadow-sm ring-1 ring-surface ${CHIP[size]}`} aria-label={`Level ${level}`}>
        LV {level}
      </span>
    </span>
  );
}

/** The badge art with "LVL n" on it (Ethereal banner, badges page). */
export function LevelPlaque({ level, className = "" }: { level: number; className?: string }) {
  return (
    <span className={`relative inline-grid shrink-0 place-items-center ${className}`} aria-label={`Level ${level}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={levelArt(level).replace("level-", "frame-")} alt="" className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]" />
      <span className="absolute top-1/2 -translate-y-1/3 rounded-md border border-amber-200/80 bg-gradient-to-b from-violet-700 to-violet-950 px-1.5 py-px text-[11px] font-extrabold text-amber-100 shadow">LVL {level}</span>
    </span>
  );
}

/**
 * Header row for a post / comment / chat: photo, name, meta. Diamond and up
 * get the light run-through; Ethereal gets the full purple banner.
 */
export function LevelHeader({
  level,
  avatar,
  children,
  className = "",
}: {
  level: number;
  avatar: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  if (isEtherealTier(level))
    return (
      <Sweep level={level} className={`lvl-banner flex items-center gap-3 rounded-2xl px-2.5 py-2 text-white ${className}`}>
        {avatar}
        <div className="relative z-[2] min-w-0 flex-1 [&_*]:!text-white/95">{children}</div>
        <LevelPlaque level={level} className="relative z-[2] h-12 w-16" />
      </Sweep>
    );
  return (
    <Sweep level={level} className={`flex items-center gap-3 rounded-2xl ${isSweepTier(level) ? "px-1 py-1" : ""} ${className}`}>
      {avatar}
      <div className="relative z-[2] min-w-0 flex-1">{children}</div>
    </Sweep>
  );
}

/** Your own level, lifetime total and progress to the next level. */
export function useMyLevel() {
  const { session, records } = useStore();
  const total = session ? lifetimeTotal(session.role, records) : 0;
  return { total, ...levelProgress(total) };
}
