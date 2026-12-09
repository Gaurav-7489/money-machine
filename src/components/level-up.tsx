"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { frameArt, tierOf, LEVEL_AMOUNTS } from "@/lib/levels";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useFeedback } from "./feedback";
import { useMyLevel } from "./level-badge";

// ── Sound ───────────────────────────────────────────────────────────────────
// Made in the browser (no audio files): a rising fanfare, a soft boom and a shimmer.

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  return ctx;
}

/** Phones only allow sound after a tap: wake the audio on the first one. */
export function useUnlockAudio() {
  useEffect(() => {
    const unlock = () => void audio()?.resume().catch(() => {});
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);
}

function tone(a: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, gain: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

export function playLevelUp() {
  const a = audio();
  if (!a) return;
  void a.resume().catch(() => {});
  const t = a.currentTime + 0.05;
  // soft boom as the badge lands
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.5);
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.7);
  // fanfare: C E G C' then a held chord
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    tone(a, f, t + 0.25 + i * 0.11, 0.35, "triangle", 0.18);
    tone(a, f * 2, t + 0.25 + i * 0.11, 0.2, "sine", 0.04);
  });
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(a, f, t + 0.75, 1.3, "triangle", 0.09));
  // shimmer
  for (let i = 0; i < 14; i++) tone(a, 1800 + ((i * 397) % 1600), t + 0.8 + i * 0.06, 0.25, "sine", 0.03);
}

// ── Pop-up ──────────────────────────────────────────────────────────────────

/** Shows the celebration when your badge level goes up (once per level). */
export function LevelUpWatcher() {
  const { ready, seenLevel, update } = useStore();
  const { level } = useMyLevel();
  const [show, setShow] = useState<{ level: number; preview: boolean } | null>(null);
  useUnlockAudio();

  useEffect(() => {
    if (!ready) return;
    // First run: remember the current level without a pop-up.
    if (seenLevel === null) return update((s) => ({ ...s, seenLevel: level }));
    if (level > seenLevel && !show) setShow({ level, preview: false });
  }, [ready, level, seenLevel, show, update]);

  useEffect(() => {
    const onPreview = (e: Event) => setShow({ level: (e as CustomEvent<number>).detail || 1, preview: true });
    window.addEventListener("mm:levelup-preview", onPreview);
    return () => window.removeEventListener("mm:levelup-preview", onPreview);
  }, []);

  function close() {
    if (show && !show.preview) update((s) => ({ ...s, seenLevel: Math.max(s.seenLevel ?? 0, show.level) }));
    setShow(null);
  }

  return <LevelUpDialog level={show?.level ?? null} preview={!!show?.preview} onClose={close} />;
}

export function previewLevelUp(level: number) {
  window.dispatchEvent(new CustomEvent("mm:levelup-preview", { detail: level }));
}

function LevelUpDialog({ level, preview, onClose }: { level: number | null; preview: boolean; onClose: () => void }) {
  const { session } = useStore();
  const { toast } = useFeedback();
  const ref = useRef<HTMLDialogElement>(null);
  const sparks = useMemo(
    () => Array.from({ length: 28 }, (_, i) => ({ angle: (i / 28) * 360 + ((i * 47) % 13), dist: 110 + ((i * 31) % 90), delay: 0.35 + ((i * 7) % 10) / 40, size: 4 + (i % 4) * 2 })),
    [],
  );

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (level && !d.open) {
      d.showModal();
      playLevelUp();
      navigator.vibrate?.([30, 60, 30, 60, 80]);
    }
    if (!level && d.open) d.close();
  }, [level]);

  if (!session) return null;
  const tier = level ? tierOf(level) : null;
  const isBiz = session.role === "business";

  async function share() {
    if (!level || !tier) return;
    const text = `🏆 I just reached Level ${level} (${tier.name}) on Money Machine!`;
    try {
      if (navigator.share) await navigator.share({ text, url: window.location.origin });
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.origin}`);
        toast("Copied. Paste it anywhere to share!");
      }
    } catch {
      /* share sheet closed */
    }
  }

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label="Level up" className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-black/80">
      {level && tier && (
        <div className={`lvl-hero lvl-hero-on lvl-${tier.id} levelup-in relative flex h-full w-full flex-col items-center justify-center px-6 text-center text-white`}>
          <span className="lvl-rays levelup-rays" aria-hidden="true" />
          <span className="lvl-sparkle" aria-hidden="true" />
          <p className="levelup-rise relative z-[2] text-[13px] font-bold uppercase tracking-[0.35em] text-white/80" style={{ animationDelay: "0.15s" }}>Level up</p>
          <div className="relative z-[2] mt-4 grid place-items-center">
            <span className="levelup-glow absolute h-56 w-56 rounded-full" aria-hidden="true" />
            {sparks.map((s, i) => (
              <span key={i} className="levelup-spark absolute rounded-full" aria-hidden="true" style={{ width: s.size, height: s.size, animationDelay: `${s.delay}s`, ["--tx" as string]: `${Math.cos((s.angle * Math.PI) / 180) * s.dist}px`, ["--ty" as string]: `${Math.sin((s.angle * Math.PI) / 180) * s.dist}px` }} />
            ))}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={frameArt(level)} alt={`Level ${level} badge`} className="levelup-badge relative w-64 max-w-[70vw] drop-shadow-[0_10px_40px_rgb(0_0_0/0.6)]" />
          </div>
          <p className="lvl-chip levelup-rise relative z-[2] -mt-2 rounded-full px-4 py-1 text-[15px] font-extrabold tracking-[0.14em] shadow-lg ring-1 ring-white/40" style={{ animationDelay: "0.9s" }}>LEVEL {level}</p>
          <h2 className="levelup-rise relative z-[2] mt-5 text-[30px] font-extrabold leading-tight" style={{ animationDelay: "1.05s" }}>Congratulations, {session.displayName.split(" ")[0]}!</h2>
          <p className="levelup-rise relative z-[2] mt-1 text-[16px] font-semibold text-amber-200" style={{ animationDelay: "1.15s" }}>{tier.name} tier · {tier.motto}</p>
          <p className="levelup-rise relative z-[2] mt-2 max-w-xs text-[14px] text-white/80" style={{ animationDelay: "1.25s" }}>
            You&apos;ve {isBiz ? "spent" : "earned"} {formatMoney(LEVEL_AMOUNTS[level - 1]!, "USD")}+ through Money Machine. Your new badge is on your profile.
          </p>
          {preview && <p className="relative z-[2] mt-2 text-[11px] text-white/60">Preview</p>}
          <div className="levelup-rise relative z-[2] mt-7 grid w-full max-w-xs grid-cols-2 gap-2" style={{ animationDelay: "1.4s" }}>
            <button onClick={() => void share()} className="press inline-flex h-12 items-center justify-center gap-1.5 rounded-full bg-white text-[15px] font-semibold text-black"><Share2 className="h-4 w-4" /> Share</button>
            <button onClick={onClose} className="press h-12 rounded-full border border-white/50 text-[15px] font-semibold text-white">Continue</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
