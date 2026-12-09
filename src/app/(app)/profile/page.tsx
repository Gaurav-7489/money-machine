"use client";

import { BadgeAvatar, ProfileHero, useMyLevel } from "@/components/level-badge";
import { AchievementsCard } from "@/components/achievements-card";
import { tierOf } from "@/lib/levels";
import { TabIndicator } from "@/components/motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AtSign, Bot, ShieldAlert, CalendarClock, FileSignature, ChevronRight, CreditCard, Eye, ShieldCheck, Grid3x3, Link2, LogOut, Mail, MapPin, Pencil, Repeat2, Rocket, Star, Users, Wallet } from "lucide-react";
import { Avatar, TONES } from "@/components/art";
import { useFeedback } from "@/components/feedback";
import { PostCard } from "@/components/feed/post-card";
import { Button, EmptyState, Field, Sheet, inputCls, selectCls } from "@/components/ui";
import { EARNING_MODELS, NICHES, earningLabel } from "@/lib/catalog";
import { LocationPicker } from "@/components/location-picker";
import { ImageSlot } from "@/components/image-slot";
import { DEFAULT_CURRENCY, currencySymbol, formatCompact, formatMoney } from "@/lib/format";
import { useFeed } from "@/lib/feed";
import { useGrowth, useMoney, useMyPrograms } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { medalCounts } from "@/lib/leaderboard";
import type { Session } from "@/lib/types";
import { fieldErrors, profileInput, type FieldErrors } from "@/lib/validation";
import { priceKindsFor } from "@/lib/pricing";
import { PriceFields } from "@/components/price-fields";
import { PaymentGatewayConnect, SocialConnect, viewsFrom } from "@/components/connect-accounts";

type Form = {
  displayName: string;
  bio: string;
  category: string;
  niches: string[];
  lookingFor: string[];
  country: string;
  region: string;
  city: string;
  currency: string;
  priceFrom: string;
  priceTo: string;
  perSaleMin: string;
  perSaleMax: string;
  perThousandMin: string;
  perThousandMax: string;
  earningModels: string[];
  instagram: string;
  youtube: string;
  x: string;
  email: string;
};

function toForm(s: Session): Form {
  const str = (v: number | undefined) => (v === undefined ? "" : String(v));
  return {
    displayName: s.displayName,
    bio: s.bio ?? "",
    category: s.category ?? "",
    niches: s.niches ?? (s.category ? [s.category] : []),
    lookingFor: s.lookingFor ?? [],
    country: s.country ?? "",
    region: s.region ?? "",
    city: s.city ?? "",
    currency: s.currency ?? DEFAULT_CURRENCY,
    priceFrom: str(s.priceFrom),
    priceTo: str(s.priceTo),
    perSaleMin: str(s.perSaleMin ?? s.perSale),
    perSaleMax: str(s.perSaleMax ?? s.perSale),
    perThousandMin: str(s.perThousandMin),
    perThousandMax: str(s.perThousandMax),
    earningModels: s.earningModels ?? [],
    instagram: s.instagram ?? "",
    youtube: s.youtube ?? "",
    x: s.x ?? "",
    email: s.email ?? "",
  };
}

/** Which profile details help others find you; used for the completeness meter. */
function completeness(s: Session) {
  const steps = [
    { done: !!s.bio, label: "Add a short bio" },
    { done: (s.niches ?? []).length > 0 || !!s.category, label: "Pick your niches" },
    { done: !!s.country, label: "Add where you're based" },
    { done: (s.earningModels ?? []).length > 0, label: s.role === "business" ? "Choose how you work with creators" : "Choose how you earn" },
    { done: s.priceFrom !== undefined || s.priceTo !== undefined || s.perSaleMin !== undefined || s.perThousandMin !== undefined || priceKindsFor(s.earningModels ?? []).length === 0, label: "Add your prices" },
    { done: !!(s.instagram || s.youtube || s.x), label: "Add a social media handle" },
    s.role === "business"
      ? { done: !!s.paymentGateway, label: "Connect your payment gateway" }
      : { done: !!(s.socialAccounts?.instagram || s.socialAccounts?.youtube), label: "Connect Instagram or YouTube" },
  ];
  return { percent: Math.round((steps.filter((x) => x.done).length / steps.length) * 100), next: steps.find((x) => !x.done) };
}

function ChipField({ label, options, value, onChange }: { label: string; options: { id: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">{label} <span className="font-normal text-muted">(optional)</span></p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = value.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])} className={`press h-9 rounded-full px-3 text-[13px] font-semibold ${on ? "bg-aurora text-on-accent" : "border border-line bg-surface hover:bg-elevated"}`}>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EditProfile({ session, onDone }: { session: Session; onDone: () => void }) {
  const { update } = useStore();
  const { toast } = useFeedback();
  const [form, setForm] = useState<Form>(() => toForm(session));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [gateway, setGateway] = useState(session.paymentGateway);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };
  const isBiz = session.role === "business";
  const sym = currencySymbol(form.currency);
  const kinds = priceKindsFor(form.earningModels);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileInput.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      toast("Please fix the highlighted fields.", "error");
      return;
    }
    update((s) =>
      s.session
        ? {
            ...s,
            session: {
              ...s.session,
              ...parsed.data,
              commissionPercent: undefined,
              perSale: undefined,
              socialApi: undefined,
              paymentGateway: isBiz ? gateway : undefined,
              region: form.region || undefined,
              currency: form.currency || DEFAULT_CURRENCY,
              category: parsed.data.niches[0] ?? parsed.data.category,
              payPerVideoMin: parsed.data.priceFrom,
              payPerVideoMax: parsed.data.priceTo,
            },
          }
        : s,
    );
    toast("Profile saved!");
    onDone();
  }

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      <section className="space-y-4">
        <ImageSlot label="Profile photo" round id={session.avatarId} onChange={(id) => update((s) => (s.session ? { ...s, session: { ...s.session, avatarId: id } } : s))} />
        <p className="text-[12px] text-muted">Your photo sits in the middle of your badge at the top of your profile.</p>
      </section>
      <section className="space-y-4 border-t border-line pt-4">
        <h3 className="text-sm font-bold">About you</h3>
        <Field label={isBiz ? "Brand name" : "Name"} error={errors.displayName}>
          <input className={inputCls} value={form.displayName} onChange={set("displayName")} aria-invalid={!!errors.displayName} />
        </Field>
        <Field label="Bio" optional error={errors.bio} hint={`${form.bio.length}/160`}>
          <textarea className={`${inputCls} min-h-20`} maxLength={160} value={form.bio} onChange={set("bio")} placeholder={isBiz ? "e.g. Clean skincare made in India." : "e.g. Fitness creator sharing 20-minute home workouts."} />
        </Field>
        <ChipField label={isBiz ? "What your business does" : "Content you create"} options={NICHES.map((n) => ({ id: n, label: n }))} value={form.niches} onChange={(v) => setForm((f) => ({ ...f, niches: v }))} />
        {isBiz && <ChipField label="Creators you're looking for" options={NICHES.map((n) => ({ id: n, label: n }))} value={form.lookingFor} onChange={(v) => setForm((f) => ({ ...f, lookingFor: v }))} />}
        <LocationPicker value={{ country: form.country, region: form.region }} onChange={(v) => setForm((f) => ({ ...f, country: v.country, region: v.region, currency: v.currency || f.currency }))} />
        <Field label="City" optional>
          <input className={inputCls} value={form.city} onChange={set("city")} placeholder="e.g. Pune" maxLength={60} />
        </Field>
        <p className="text-[12px] text-muted">All amounts on Money Machine are in US dollars ($).</p>
      </section>

      <section className="space-y-4 border-t border-line pt-4">
        <h3 className="flex items-center gap-1 text-sm font-bold">
          Working together
        </h3>
        <div>
          <p className="mb-1.5 text-[13px] font-medium">{isBiz ? "How you work with creators" : "Means of earning"}</p>
          <div className="flex flex-wrap gap-1.5">
            {EARNING_MODELS.map((m) => {
              const on = form.earningModels.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  title={m.hint}
                  onClick={() => setForm((f) => ({ ...f, earningModels: on ? f.earningModels.filter((x) => x !== m.id) : [...f.earningModels, m.id] }))}
                  className={`press h-9 rounded-full px-3 text-[13px] font-semibold ${on ? "bg-aurora text-on-accent" : "border border-line bg-surface hover:bg-elevated"}`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
        {kinds.length > 0 ? (
          <PriceFields
            kinds={kinds}
            currency={form.currency}
            labels={{ video: isBiz ? "Budget per video" : "Price per video" }}
            value={{ video: { min: form.priceFrom, max: form.priceTo }, sale: { min: form.perSaleMin, max: form.perSaleMax }, views: { min: form.perThousandMin, max: form.perThousandMax } }}
            onChange={(k, r) => {
              const keys = { video: ["priceFrom", "priceTo"], sale: ["perSaleMin", "perSaleMax"], views: ["perThousandMin", "perThousandMax"] }[k] as [keyof Form, keyof Form];
              setForm((f) => ({ ...f, [keys[0]]: r.min, [keys[1]]: r.max }));
              setErrors((x) => ({ ...x, [keys[0]]: "", [keys[1]]: "" }));
            }}
            errors={{ video: errors.priceTo || errors.priceFrom, sale: errors.perSaleMax || errors.perSaleMin, views: errors.perThousandMax || errors.perThousandMin }}
          />
        ) : (
          form.earningModels.length > 0 && <p className="text-[13px] text-muted">Free PR packages and product seeding are free, so there&apos;s no price to set.</p>
        )}
      </section>

      <section className="space-y-4 border-t border-line pt-4">
        <h3 className="text-sm font-bold">Social media & contact</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label="Instagram" optional error={errors.instagram}>
            <input className={inputCls} autoCapitalize="none" placeholder="@yourname" value={form.instagram} onChange={set("instagram")} aria-invalid={!!errors.instagram} />
          </Field>
          <Field label="YouTube" optional error={errors.youtube}>
            <input className={inputCls} autoCapitalize="none" placeholder="@yourchannel" value={form.youtube} onChange={set("youtube")} aria-invalid={!!errors.youtube} />
          </Field>
          <Field label="X (Twitter)" optional error={errors.x}>
            <input className={inputCls} autoCapitalize="none" placeholder="@yourname" value={form.x} onChange={set("x")} aria-invalid={!!errors.x} />
          </Field>
        </div>
        <Field label="Public email" optional error={errors.email}>
          <input type="email" className={inputCls} autoCapitalize="none" placeholder="name@example.com" value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
        </Field>
      </section>

      <section className="space-y-4 border-t border-line pt-4">
        <h3 className="text-sm font-bold">{isBiz ? "Payment gateway" : "Monthly views"}</h3>
        {isBiz ? (
          <PaymentGatewayConnect value={gateway} onChange={setGateway} />
        ) : (
          <SocialConnect
            value={session.socialAccounts}
            onDisconnect={(p) =>
              update((s) => {
                if (!s.session) return s;
                const socialAccounts = { ...s.session.socialAccounts, [p]: undefined };
                const views = viewsFrom(socialAccounts);
                return { ...s, session: { ...s.session, socialAccounts, monthlyViews: views, monthlyViewsAt: views === undefined ? undefined : s.session.monthlyViewsAt } };
              })
            }
          />
        )}
      </section>

      <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-line bg-surface px-5 py-3">
        <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>Cancel</Button>
        <Button type="submit" className="flex-1">Save</Button>
      </div>
    </form>
  );
}

export default function Profile() {
  const { session, posts, following, reposts, contracts, achievements, reset, update } = useStore();
  const { summary } = useMoney();
  const growth = useGrowth();
  const programs = useMyPrograms();
  const { level, shown, hidden } = useMyLevel();
  const feed = useFeed();
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<"posts" | "reposts">("posts");

  // Back from "Connect Instagram / YouTube": save the account and its views.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const provider = q.get("social");
    const err = q.get("social_error");
    if (!provider && !err) return;
    window.history.replaceState(null, "", "/profile");
    const NAMES: Record<string, string> = { instagram: "Instagram", youtube: "YouTube" };
    if (err) {
      const [p, why] = err.split(":");
      const name = NAMES[p ?? ""] ?? "That account";
      const text: Record<string, string> = {
        setup: `${name} connect isn't switched on yet. It needs the app keys set up first.`,
        cancelled: `${name} wasn't connected.`,
        expired: `The ${name} login took too long. Please try again.`,
        failed: name === "Instagram" ? "Couldn't connect Instagram. It needs a Business or Creator account." : `Couldn't connect ${name}. Please try again.`,
      };
      toast(text[why ?? ""] ?? `Couldn't connect ${name}.`, "error");
      return;
    }
    if (provider !== "instagram" && provider !== "youtube") return;
    const raw = q.get("views");
    const views = raw !== null && Number.isFinite(Number(raw)) ? Number(raw) : undefined;
    const account = (q.get("account") ?? "").slice(0, 80);
    update((s) => {
      if (!s.session) return s;
      const socialAccounts = { ...s.session.socialAccounts, [provider]: { account, connectedAt: new Date().toISOString(), views } };
      const total = viewsFrom(socialAccounts);
      return { ...s, session: { ...s.session, socialAccounts, socialApi: undefined, monthlyViews: total, monthlyViewsAt: total === undefined ? undefined : new Date().toISOString() } };
    });
    toast(`${NAMES[provider]} connected`);
  }, [update, toast]);

  if (!session) return null;
  const myPosts = posts.filter((p) => p.authorHandle === session.handle);
  const reposted = feed.filter((p) => reposts.includes(p.id));
  const isBiz = session.role === "business";
  const done = completeness(session);

  async function signOut() {
    const ok = await confirm({
      title: "Sign out and clear your data?",
      body: "In this preview your profile, posts, messages and money records are stored only on this device. Signing out deletes them. This can't be undone.",
      confirmLabel: "Sign out & clear",
      danger: true,
    });
    if (!ok) return;
    reset();
    router.replace("/");
  }

  const money = (v: number) => formatMoney(v, session.currency);
  const tools = [
    isBiz
      ? { href: "/money", label: "Profit", value: `${growth.profit < 0 ? "−" : ""}${money(Math.abs(growth.profit))}`, icon: Rocket }
      : { href: "/money", label: "Earned", value: money(summary.total), icon: Wallet },
    { href: "/affiliates", label: isBiz ? "Programs running" : "Programs joined", value: String(programs.length), icon: Link2 },
    { href: "/badges", label: hidden ? "Badge (hidden)" : "Badge level", value: level ? `Level ${level} · ${tierOf(level).name}` : "Not yet", icon: Star },
  ];
  const socials = [
    ["Instagram", session.instagram],
    ["YouTube", session.youtube],
    ["X", session.x],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="mx-auto max-w-5xl">
      {/* Top: your badge with your photo in the middle, on your tier's colours */}
      <ProfileHero level={shown} className="-mx-4 -mt-4 px-4 pb-8 pt-[calc(env(safe-area-inset-top)+2.5rem)] md:mx-0 md:mt-0 md:rounded-[22px] md:pt-12">
        <div className="flex flex-col items-center">
          <BadgeAvatar level={shown} name={session.displayName} tone={isBiz ? "violet" : "rose"} square={isBiz} photoId={session.avatarId} className={shown ? "w-60 md:w-72" : ""} />
          {shown > 0 ? (
            <Link href="/badges" className="mt-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-white/75 hover:text-white">{tierOf(shown).name} tier · {tierOf(shown).motto}</Link>
          ) : (
            <Link href="/badges" className="link-draw mt-3 text-[13px] font-medium text-muted">{level ? "Your badge is hidden" : "Your first badge comes at $5,000"}</Link>
          )}
        </div>
      </ProfileHero>

      <div className="grid gap-10 md:grid-cols-12 md:gap-12">
        <section className="md:col-span-7" aria-label="About you">
          <h1 className="mt-6 text-xl font-bold tracking-tight">{session.displayName}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted">
            <span>@{session.handle}</span>
            <span className="rounded-full border border-line px-2 py-px text-[12px] font-medium text-ink">{isBiz ? "Business" : "Creator"}</span>
            {session.country && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {[session.city, session.region, session.country].filter(Boolean).join(", ")}</span>}
          </p>
          {session.bio && <p className="mt-2 max-w-md text-sm">{session.bio}</p>}
          {(session.niches ?? []).length > 0 && (
            <p className="mt-5 flex flex-wrap gap-1.5">
              {session.niches!.map((n) => <span key={n} className="rounded-full bg-elevated px-3 py-1 text-[13px] font-medium">{n}</span>)}
            </p>
          )}
          {isBiz && (session.lookingFor ?? []).length > 0 && <p className="mt-3 text-[13px] text-muted">Looking for <span className="font-medium text-ink">{session.lookingFor!.join(", ")}</span> creators</p>}
          {(socials.length > 0 || session.email) && (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
              {socials.map(([k, v]) => (
                <li key={k} className="inline-flex items-center gap-1"><AtSign className="h-3 w-3" /> {k} <span className="font-medium text-ink">{v}</span></li>
              ))}
              {session.email && <li className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> <span className="font-medium text-ink">{session.email}</span></li>}
            </ul>
          )}
          {(session.earningModels ?? []).length > 0 && (
            <p className="mt-4 flex flex-wrap gap-1.5">
              {session.earningModels!.map((m) => <span key={m} className="rounded-full border border-line px-2.5 py-0.5 text-[12px] font-medium text-muted">{earningLabel(m)}</span>)}
            </p>
          )}
          <p className="mt-4 flex items-center gap-2 text-[13px]">
            {isBiz ? (
              session.paymentGateway ? (
                <><ShieldCheck className="h-4 w-4 text-brand-700" /> <span><span className="font-semibold">{session.paymentGateway.provider}</span> connected, sales are tracked</span></>
              ) : (
                <><CreditCard className="h-4 w-4 text-muted" /> <button onClick={() => setEditing(true)} className="link-draw font-medium">Connect your payment gateway</button></>
              )
            ) : session.monthlyViews !== undefined ? (
              <><Eye className="h-4 w-4 text-brand-700" /> <span><span className="font-semibold tabular-nums">{formatCompact(session.monthlyViews)}</span> monthly views</span></>
            ) : session.socialAccounts?.instagram || session.socialAccounts?.youtube ? (
              <><Eye className="h-4 w-4 text-muted" /> <span className="text-muted">Connected as {[session.socialAccounts.instagram?.account, session.socialAccounts.youtube?.account].filter(Boolean).join(" · ")}. Views show once the platform shares them.</span></>
            ) : (
              <><Eye className="h-4 w-4 text-muted" /> <button onClick={() => setEditing(true)} className="link-draw font-medium">Connect your social media to show monthly views</button></>
            )}
          </p>
          <dl className="mt-8 grid max-w-sm grid-cols-3 border-y border-line">
            <div className="flex flex-col py-3"><dt className="text-[12px] text-muted">Posts</dt><dd className="font-display order-first text-xl leading-tight tabular-nums">{myPosts.length}</dd></div>
            <div className="flex flex-col border-l border-line py-3 pl-4"><dt className="text-[12px] text-muted">Reposts</dt><dd className="font-display order-first text-xl leading-tight tabular-nums">{reposts.length}</dd></div>
            <Link href="/friends" className="flex flex-col border-l border-line py-3 pl-4 transition-colors hover:bg-elevated"><dt className="text-[12px] text-muted">Friends</dt><dd className="font-display order-first text-xl leading-tight tabular-nums">{following.length}</dd></Link>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="secondary" size="lg" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit Profile
            </Button>
            <Button variant="ghost" size="lg" className="!bg-danger !text-on-danger hover:opacity-90" onClick={signOut}>
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </div>
        </section>

        <aside className="space-y-8 md:col-span-5 md:pt-14" aria-label="Your tools">
          {done.percent < 100 && (
            <section className="border-t border-line pt-3">
              <div className="flex items-baseline justify-between text-[14px]">
                <p className="font-semibold">Your profile is {done.percent}% complete</p>
                <button onClick={() => setEditing(true)} className="link-draw font-medium">Finish it</button>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-elevated" role="progressbar" aria-valuenow={done.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
                <div className="h-full rounded-full bg-signal transition-[width] duration-700" style={{ width: `${done.percent}%` }} />
              </div>
              {done.next && <p className="mt-2 text-[13px] text-muted">Next step: {done.next.label}</p>}
            </section>
          )}

          <AchievementsCard counts={medalCounts(achievements)} empty="Finish in the top 3 of the daily or monthly Top 10 to win a medal. They show here for everyone to see." />

          <section className="border-t border-line pt-3">
            <h2 className="font-text text-[14px] font-semibold">Your numbers</h2>
            <ul className="mt-2 divide-y divide-line border-b border-line">
              {tools.map(({ href, label, value, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className="group flex items-center gap-3 py-3.5">
                    <Icon className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.7} />
                    <span className="flex-1 text-[14px] text-muted">{label}</span>
                    <span className="font-display text-xl leading-tight tabular-nums">{value}</span>
                    <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/subscription" className="group flex items-center gap-3 py-3.5">
                  <CalendarClock className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.7} />
                  <span className="flex-1 text-[14px] text-muted">Subscription</span>
                  <span className="text-[14px] font-medium">Plan & payments</span>
                  <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
              <li>
                <Link href="/friends" className="group flex items-center gap-3 py-3.5">
                  <Users className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.7} />
                  <span className="flex-1 text-[14px] text-muted">Friends</span>
                  <span className="text-[14px] font-medium tabular-nums">{following.length} {following.length === 1 ? "friend" : "friends"}</span>
                  <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
              <li>
                <Link href="/assistant" className="group flex items-center gap-3 py-3.5">
                  <Bot className="h-[18px] w-[18px] shrink-0 text-brand-700" strokeWidth={1.7} />
                  <span className="flex-1 text-[14px] text-muted">Help assistant</span>
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[12px] font-semibold text-brand-700 dark:bg-brand-500/15">Ask AI</span>
                  <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
              <li>
                <Link href="/guidelines" className="group flex items-center gap-3 py-3.5">
                  <ShieldAlert className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.7} />
                  <span className="flex-1 text-[14px] text-muted">Community rules & safety</span>
                  <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
              <li>
                <Link href="/contracts" className="group flex items-center gap-3 py-3.5">
                  <FileSignature className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.7} />
                  <span className="flex-1 text-[14px] text-muted">Contracts</span>
                  <span className="text-[14px] font-medium tabular-nums">{contracts.length} saved</span>
                  <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <section className="mt-16">
        <div role="tablist" aria-label="Your content" className="mb-4 flex border-b border-line">
          {([["posts", "Posts", Grid3x3, myPosts.length], ["reposts", "Reposts", Repeat2, reposted.length]] as const).map(([id, label, Icon, n]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`relative flex items-center gap-1.5 px-4 pb-3 text-sm ${tab === id ? "font-semibold" : "text-muted hover:text-ink"}`}
            >
              <Icon className="h-4 w-4" /> {label} ({n})
              {tab === id && <TabIndicator group="profile" />}
            </button>
          ))}
        </div>
        {tab === "posts" &&
          (myPosts.length === 0 ? (
            <div>
              <EmptyState icon={<Grid3x3 className="h-5 w-5" />} title="No posts yet" body="Share your first post so others can see your work." action={<Link href="/create" className="press inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">Create a post</Link>} />
            </div>
          ) : (
            <ul className="grid grid-cols-3 gap-1.5 md:grid-cols-4">
              {myPosts.map((p) => (
                <li key={p.id}>
                  <Link href={`/home#${p.id}`} className={`group relative grid aspect-[4/5] place-items-center overflow-hidden rounded-[14px] bg-gradient-to-br p-3 text-center text-[13px] font-medium ${TONES[p.tone ?? "mint"].bg} ${TONES[p.tone ?? "mint"].fg}`} aria-label={p.caption}>
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image} alt="" className="photo-zoom absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span className="line-clamp-4">{p.caption}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        {tab === "reposts" &&
          (reposted.length ? (
            <div className="max-w-2xl">{reposted.map((p) => <PostCard key={p.id} post={p} />)}</div>
          ) : (
            <div>
              <EmptyState icon={<Repeat2 className="h-5 w-5" />} title="No reposts yet" body="Tap Repost under a post in your feed to share it on your profile." />
            </div>
          ))}
      </section>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit Profile">
        {editing && <EditProfile session={session} onDone={() => setEditing(false)} />}
      </Sheet>

    </div>
  );
}
