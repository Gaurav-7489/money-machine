import { BadgeCheck, Dumbbell, Headphones, Lamp, Mountain, ShoppingBag, Soup, Sparkles } from "lucide-react";
import type { Tone } from "@/lib/sample-data";
import { initials } from "@/lib/format";
import { MediaImage } from "./image-slot";

/** Dark theme: avatars are solid pastel tiles with dark letters, like the landing page. */
const DARK_AVATAR: Record<Tone, string> = {
  rose: "dark:bg-pastel-rose",
  mint: "dark:bg-pastel-mint",
  violet: "dark:bg-pastel-lilac",
  amber: "dark:bg-pastel-amber",
  sky: "dark:bg-pastel-sky",
  lime: "dark:bg-pastel-lime",
};

export const TONES: Record<Tone, { bg: string; fg: string; soft: string }> = {
  rose: { bg: "from-rose-200 via-pink-100 to-orange-100", fg: "text-rose-500", soft: "bg-rose-50 text-rose-600" },
  mint: { bg: "from-emerald-200 via-teal-100 to-lime-100", fg: "text-emerald-600", soft: "bg-emerald-50 text-emerald-700" },
  violet: { bg: "from-violet-200 via-fuchsia-100 to-pink-100", fg: "text-violet-500", soft: "bg-violet-50 text-violet-600" },
  amber: { bg: "from-amber-200 via-yellow-100 to-orange-50", fg: "text-amber-500", soft: "bg-amber-50 text-amber-700" },
  sky: { bg: "from-sky-200 via-cyan-100 to-teal-50", fg: "text-sky-600", soft: "bg-sky-50 text-sky-700" },
  lime: { bg: "from-lime-200 via-emerald-100 to-teal-50", fg: "text-lime-600", soft: "bg-lime-50 text-lime-700" },
};

const SIZES = { xs: "h-7 w-7 text-[10px]", sm: "h-9 w-9 text-xs", md: "h-11 w-11 text-sm", lg: "h-16 w-16 text-lg", xl: "h-24 w-24 text-2xl", fill: "h-full w-full text-[clamp(1.25rem,8cqw,2.5rem)]" };

export function Avatar({
  name,
  tone = "mint",
  size = "sm",
  ring = false,
  square = false,
  photoId,
}: {
  name: string;
  tone?: Tone;
  size?: keyof typeof SIZES;
  ring?: boolean;
  square?: boolean;
  /** on-device media id of a profile photo; initials show until it loads */
  photoId?: string;
}) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center bg-gradient-to-br font-semibold ${TONES[tone].bg} ${TONES[tone].fg} ${DARK_AVATAR[tone]} dark:bg-none dark:text-canvas ${SIZES[size]} ${square ? "rounded-xl" : "rounded-full"} ${ring ? "ring-2 ring-surface outline-2 outline-offset-1 outline-brand-400" : ""}`}
      aria-hidden="true"
    >
      {photoId ? (
        <span className="relative block h-full w-full overflow-hidden rounded-[inherit]">
          <span className="absolute inset-0 grid place-items-center">{initials(name)}</span>
          <MediaImage id={photoId} alt="" className="absolute inset-0 h-full w-full" />
        </span>
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function VerifiedMark() {
  return <BadgeCheck className="h-4 w-4 shrink-0 fill-sky-500 text-white" aria-label="Verified" />;
}

const MEDIA = { bottle: Sparkles, mountain: Mountain, dumbbell: Dumbbell, bag: ShoppingBag, lamp: Lamp, headphones: Headphones, bowl: Soup };
export type MediaKind = keyof typeof MEDIA;

/** Illustrative media placeholder for sample posts (no stock or real photos). */
export function MediaArt({ tone, media, label }: { tone: Tone; media: MediaKind; label?: string }) {
  const Icon = MEDIA[media];
  return (
    <div className={`relative grid aspect-[4/3] w-full place-items-center overflow-hidden bg-gradient-to-br ${TONES[tone].bg}`} role="img" aria-label={label ?? "Post media"}>
      <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/40 blur-2xl" />
      <div className="absolute -bottom-12 -right-6 h-48 w-48 rounded-full bg-white/30 blur-2xl" />
      <div className="relative grid h-24 w-24 place-items-center rounded-[2rem] bg-white/60 shadow-lg backdrop-blur">
        <Icon className={`h-11 w-11 ${TONES[tone].fg}`} strokeWidth={1.6} />
      </div>
    </div>
  );
}
