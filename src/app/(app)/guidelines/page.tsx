import { Ban, Flag, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { CATEGORY_LABEL, REPORT_REASONS } from "@/lib/moderation";

const DETAIL: Partial<Record<(typeof REPORT_REASONS)[number], string>> = {
  nudity_sexual: "Nudity, sexual acts or sexually explicit photos and videos. Swimwear, fitness and fashion that isn't sexual is fine.",
  violence_war: "Graphic violence, gore, war or terror footage, or praising attacks.",
  animal_abuse: "Hurting, killing or being cruel to animals.",
  human_abuse: "Abuse, torture or exploitation of people, including children, and self-harm content.",
  harassment_bullying: "Targeting, mocking, threatening or shaming someone, or getting others to pile on.",
  hate_abusive_language: "Slurs, hate against a group, and abusive or degrading words aimed at someone.",
};

export default function Guidelines() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Community rules" back="/profile" />
      <p className="text-[15px] text-muted">Money Machine is a place to work together. These aren&apos;t allowed in posts, comments, messages, photos or videos:</p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {REPORT_REASONS.filter((c) => DETAIL[c]).map((c) => (
          <li key={c} className="flex gap-3 py-4">
            <Ban className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div>
              <p className="font-semibold">{CATEGORY_LABEL[c]}</p>
              <p className="text-[14px] text-muted">{DETAIL[c]}</p>
            </div>
          </li>
        ))}
      </ul>
      <section className="mt-8 space-y-4 text-[15px]">
        <p className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" /> Abusive words are stopped before a post, comment or message is sent. New posts, with their photos and videos, are checked automatically, and posts that break the rules are taken down with a notification.</p>
        <p className="flex gap-3"><Flag className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" /> See something wrong? Tap ⋯ on the post and choose Report. It&apos;s reviewed straight away; if it breaks the rules it&apos;s removed and you&apos;re told. Either way it&apos;s hidden from your feed. You can also block someone from their profile.</p>
      </section>
    </div>
  );
}
