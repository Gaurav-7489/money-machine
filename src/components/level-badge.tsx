"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "./art";
import type { Tone } from "@/lib/sample-data";
import { profileByHandle } from "@/lib/sample-data";
import { frameArt, levelFor, levelProgress, lifetimeTotal, tierOf, type TierId } from "@/lib/levels";
import { useStore } from "@/lib/store";

/**
 * The badge level of any account: yours from your tracked money (0 when you
 * turned your badge off), sample profiles from their sample level.
 */
export function useLevelOf(): (handle: string) => number {
  const { session, records, hideBadge } = useStore();
  const mine = session && !hideBadge ? levelFor(lifetimeTotal(session.role, records)) : 0;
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

/**
 * Where the photo sits inside each tier's badge art: centre (top, % of the
 * art's height), photo width (% of the art's width), and how far down the
 * top of the art (crown, wings) is drawn again over the photo.
 */
const FRAME_FIT: Record<TierId, { top: number; size: number; over: number }> = {
  silver: { top: 51, size: 37, over: 0 },
  copper: { top: 51, size: 37, over: 0 },
  gold: { top: 57, size: 33, over: 27 },
  diamond: { top: 50, size: 38, over: 0 },
  fenix: { top: 58, size: 31, over: 26 },
  ethereal: { top: 62, size: 31, over: 30 },
};

/**
 * A large profile photo set in the middle of its badge art, with the level
 * under it. Only profiles and the Badges page show this; posts, comments and
 * messages show the plain photo.
 */
export function BadgeAvatar({
  level,
  name,
  tone,
  square,
  photoId,
  className = "",
}: {
  level: number;
  name: string;
  tone?: Tone;
  square?: boolean;
  photoId?: string;
  className?: string;
}) {
  const shape = square ? "rounded-[30%]" : "rounded-full";
  if (level <= 0)
    return (
      <span className={`relative inline-grid aspect-square w-36 place-items-center ${className}`}>
        <span className={`block h-full w-full overflow-hidden bg-surface p-1.5 shadow-[0_10px_30px_rgb(0_0_0/0.12)] ${shape}`}>
          <span className={`block h-full w-full overflow-hidden [container-type:inline-size] ${shape}`}>
            <Avatar name={name} tone={tone} size="fill" square={square} photoId={photoId} />
          </span>
        </span>
      </span>
    );
  const tier = tierOf(level);
  const fit = FRAME_FIT[tier.id];
  const art = frameArt(level);
  const photo: CSSProperties = { top: `${fit.top}%`, width: `${fit.size}%` };
  return (
    <span className={`lvl-frame relative inline-flex w-64 flex-col items-center ${tierClass(level)} ${className}`} title={`Level ${level} · ${tier.name}`}>
      <span className="relative block w-full">
        <span className="lvl-aura" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art} alt="" className="relative block w-full select-none drop-shadow-[0_6px_18px_rgb(0_0_0/0.45)]" draggable={false} />
        <span className={`lvl-photo absolute left-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 p-[3px] ${shape}`} style={photo}>
          <span className={`block h-full w-full overflow-hidden bg-surface [container-type:inline-size] ${shape}`}>
            <Avatar name={name} tone={tone} size="fill" square={square} photoId={photoId} />
          </span>
        </span>
        {fit.over > 0 && (
          // The crown / wings drawn again on top so they sit over the photo's edge.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 block w-full select-none" style={{ clipPath: `inset(0 0 ${100 - fit.over}% 0)` }} draggable={false} />
        )}
      </span>
      <span className="lvl-chip relative -mt-2 rounded-full px-3 py-0.5 text-[12px] font-extrabold tracking-[0.12em] shadow-md ring-1 ring-white/40" aria-label={`Level ${level}, ${tier.name}`}>
        LEVEL {level}
      </span>
    </span>
  );
}

/**
 * Header row for a post / comment / chat: photo, name, meta. Diamond and up
 * get the light run-through; Ethereal gets the royal banner with its badge
 * filling the banner's height. The banner is no taller than any other header.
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
      <Sweep level={level} className={`lvl-banner -mx-1.5 -my-1 flex h-11 items-center gap-3 rounded-2xl pl-1.5 text-white ${className}`}>
        <span className="lvl-sparkle" aria-hidden="true" />
        {avatar}
        <div className="relative z-[2] min-w-0 flex-1 [&_*]:!text-white/95">{children}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={frameArt(level)} alt="" aria-hidden="true" className="relative z-[2] h-full w-auto shrink-0 drop-shadow-[0_0_10px_rgb(251_191_36/0.55)]" />
      </Sweep>
    );
  return (
    <Sweep level={level} className={`flex items-center gap-3 rounded-2xl ${isSweepTier(level) ? "-mx-1 -my-1 px-1 py-1" : ""} ${className}`}>
      {avatar}
      <div className="relative z-[2] min-w-0 flex-1">{children}</div>
    </Sweep>
  );
}

/** Your own level, lifetime total and progress to the next level. `shown` is 0 when you turned your badge off. */
export function useMyLevel() {
  const { session, records, hideBadge } = useStore();
  const total = session ? lifetimeTotal(session.role, records) : 0;
  const p = levelProgress(total);
  return { total, ...p, hidden: hideBadge, shown: hideBadge ? 0 : p.level };
}

/** The tier backdrop of a profile's top: colours, light rays and sparkles from the badge's tier. */
export function ProfileHero({ level, children, className = "" }: { level: number; children: ReactNode; className?: string }) {
  return (
    <div className={`lvl-hero ${level > 0 ? `lvl-hero-on ${tierClass(level)}` : ""} ${className}`}>
      {level > 0 && <span className="lvl-rays" aria-hidden="true" />}
      {level > 0 && <span className="lvl-sparkle" aria-hidden="true" />}
      {children}
    </div>
  );
}
