"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, Folder, Plus, Receipt, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/art";
import { useFeedback } from "@/components/feedback";
import { Button, EmptyState, Field, SampleTag, Sheet, inputCls } from "@/components/ui";
import { formatMoney, timeAgo, uid } from "@/lib/format";
import { usePrograms } from "@/lib/hooks";
import { profileByHandle, SAMPLE_PROGRAMS } from "@/lib/sample-data";
import { useStore } from "@/lib/store";
import type { AffiliateProgram, AffiliateSale } from "@/lib/types";

const usd = (v: number) => formatMoney(v, "USD");
/** Map.groupBy, written out so older phones (Safari before 17.4) work too. */
function groupBy<T, K>(list: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const t of list) {
    const k = key(t);
    m.set(k, [...(m.get(k) ?? []), t]);
  }
  return m;
}

const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

/** Demo ledgers, shown only until you have real sales. Clearly tagged SAMPLE. */
function sampleSales(): AffiliateSale[] {
  const rows: [string, string, number, number, boolean][] = [
    ["s_prog_glow", "aanya.creates", 150, 3, false],
    ["s_prog_glow", "aanya.creates", 150, 9, false],
    ["s_prog_glow", "aanya.creates", 150, 12, false],
    ["s_prog_glow", "aanya.creates", 120, 20, true],
    ["s_prog_glow", "zoya.glam", 90, 1, false],
    ["s_prog_fit", "kavya.fit", 60, 2, false],
    ["s_prog_fit", "kavya.fit", 60, 6, true],
    ["s_prog_brandco", "meera.home", 75, 4, false],
  ];
  return rows.map(([programId, creatorHandle, commission, days, paid], i) => ({
    id: `s_sale_${i}`,
    programId,
    creatorHandle,
    commission,
    orderRef: `#${4810 + i * 7}`,
    at: ago(days),
    paidAt: paid ? ago(days - 1) : undefined,
    source: "gateway",
    sample: true,
  }));
}

type Ledger = { key: string; title: string; sub: string; avatar: { name: string; tone?: Parameters<typeof Avatar>[0]["tone"]; square?: boolean }; sales: AffiliateSale[]; program?: AffiliateProgram; creatorHandle?: string };

const due = (sales: AffiliateSale[]) => sales.filter((s) => !s.paidAt).reduce((t, s) => t + s.commission, 0);
const paid = (sales: AffiliateSale[]) => sales.filter((s) => s.paidAt).reduce((t, s) => t + s.commission, 0);

function LedgerCard({ l, side, onRecord, onPaid }: { l: Ledger; side: "business" | "creator"; onRecord?: () => void; onPaid?: () => void }) {
  const [open, setOpen] = useState(false);
  const owed = due(l.sales);
  const sample = l.sales.length > 0 && l.sales.every((s) => s.sample);
  const verified = l.sales.length > 0 && l.sales.every((s) => s.source === "gateway");
  return (
    <li className="overflow-hidden rounded-[20px] border border-line bg-surface">
      <div className="flex items-center gap-3 px-4 pt-4">
        {side === "creator" ? <Folder className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" /> : null}
        <Avatar name={l.avatar.name} tone={l.avatar.tone} size="sm" square={l.avatar.square} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{l.title}</p>
          <p className="truncate text-[12px] text-muted">{l.sub}</p>
        </div>
        {sample && <SampleTag />}
      </div>
      <div className="px-4 pb-3 pt-3">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Affiliate payment</p>
        <p className="mt-0.5 text-[14px]">{side === "business" ? `${l.avatar.name.split(" ")[0]}'s commission` : "Your commission due"}</p>
        <p className="font-display text-3xl font-semibold tabular-nums">{usd(owed)}</p>
        <p className="mt-1 text-[13px] text-muted">
          <span className="font-semibold text-ink">{l.sales.length}</span> sale{l.sales.length === 1 ? "" : "s"} through {side === "business" ? "their" : "your"} affiliate link · {usd(paid(l.sales))} paid
        </p>
        <p className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium ${verified ? "text-gain" : "text-muted"}`}>
          <ShieldCheck className="h-3.5 w-3.5" /> {l.sales.length === 0 ? "No sales yet" : verified ? "Tracked from the payment gateway" : "Recorded by the business"}
        </p>
      </div>
      <div className="flex items-center gap-2 border-t border-line px-3 py-2">
        <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="press inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-muted hover:text-ink">
          Sales <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
        </button>
        <span className="flex-1" />
        {onRecord && <button onClick={onRecord} className="press inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-ink hover:bg-canvas"><Plus className="h-4 w-4" /> Record sale</button>}
        {onPaid && owed > 0 && <Button size="sm" onClick={onPaid}><CheckCircle2 className="h-4 w-4" /> Mark {usd(owed)} paid</Button>}
      </div>
      {open && (
        <ul className="divide-y divide-line border-t border-line text-[13px]">
          {l.sales.length === 0 && <li className="px-4 py-3 text-muted">No sales through this link yet.</li>}
          {[...l.sales].sort((a, b) => b.at.localeCompare(a.at)).map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{s.orderRef ? `Order ${s.orderRef}` : "Sale"}</span>
                <span className="text-muted"> · {timeAgo(s.at)}</span>
              </span>
              <span className="tabular-nums font-semibold">{usd(s.commission)}</span>
              <span className={`w-14 text-right text-[11px] font-semibold ${s.paidAt ? "text-gain" : "text-amber-600"}`}>{s.paidAt ? "Paid" : "Due"}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Business side: one card per creator, with the commission owed and sales they brought in. */
export function BusinessPayments() {
  const { session, programs, applications, affiliateSales, update } = useStore();
  const { confirm, toast } = useFeedback();
  const [recordFor, setRecordFor] = useState<Ledger | null>(null);
  const mine = programs.filter((p) => p.ownerHandle === session!.handle);
  const ids = new Set(mine.map((p) => p.id));
  const sales = affiliateSales.filter((s) => ids.has(s.programId));
  const creators = new Map<string, Ledger>();
  const add = (program: AffiliateProgram, handle: string) => {
    const key = `${program.id}:${handle}`;
    if (creators.has(key)) return;
    const prof = profileByHandle(handle);
    creators.set(key, { key, title: prof?.name ?? `@${handle}`, sub: `@${handle} · ${program.name}`, avatar: { name: prof?.name ?? handle, tone: prof?.tone ?? "rose" }, sales: [], program, creatorHandle: handle });
  };
  for (const a of applications) if (a.status === "approved" && ids.has(a.programId)) add(mine.find((p) => p.id === a.programId)!, a.creatorHandle);
  for (const s of sales) add(mine.find((p) => p.id === s.programId)!, s.creatorHandle);
  for (const s of sales) creators.get(`${s.programId}:${s.creatorHandle}`)!.sales.push(s);

  let ledgers = [...creators.values()];
  const showingSample = ledgers.length === 0;
  if (showingSample) {
    const demo = sampleSales().filter((s) => s.programId === "s_prog_glow");
    const byCreator = groupBy(demo, (s) => s.creatorHandle);
    ledgers = [...byCreator].map(([handle, list]) => {
      const prof = profileByHandle(handle);
      return { key: handle, title: prof?.name ?? handle, sub: `@${handle} · Sample program`, avatar: { name: prof?.name ?? handle, tone: prof?.tone }, sales: list };
    });
  }
  const totalDue = ledgers.reduce((t, l) => t + due(l.sales), 0);

  async function markPaid(l: Ledger) {
    const ok = await confirm({ title: `Mark ${usd(due(l.sales))} as paid?`, body: `Use this once you've paid ${l.title} outside Money Machine. Both of you will see it as paid.`, confirmLabel: "Mark paid" });
    if (!ok) return;
    const now = new Date().toISOString();
    const keys = new Set(l.sales.filter((s) => !s.paidAt).map((s) => s.id));
    update((st) => ({ ...st, affiliateSales: st.affiliateSales.map((s) => (keys.has(s.id) ? { ...s, paidAt: now } : s)) }));
    toast("Marked as paid");
  }

  return (
    <section aria-label="Affiliate payments">
      <Summary due={totalDue} count={ledgers.reduce((t, l) => t + l.sales.length, 0)} label="Commission you owe creators" gateway={!!session?.paymentGateway} side="business" />
      {showingSample && <p className="mb-3 text-[13px] text-muted">This is a sample. When creators you approve bring in sales, each one gets a card here.</p>}
      <ul className="space-y-3">
        {ledgers.map((l) => (
          <LedgerCard key={l.key} l={l} side="business" onRecord={l.program ? () => setRecordFor(l) : undefined} onPaid={l.program ? () => markPaid(l) : undefined} />
        ))}
      </ul>
      <RecordSale ledger={recordFor} onClose={() => setRecordFor(null)} />
    </section>
  );
}

function RecordSale({ ledger, onClose }: { ledger: Ledger | null; onClose: () => void }) {
  const { update } = useStore();
  const { toast } = useFeedback();
  const [amount, setAmount] = useState("");
  const [order, setOrder] = useState("");
  const [error, setError] = useState<string>();
  const p = ledger?.program;
  const fallback = p?.perSaleMin ?? p?.perSaleMax;

  function save(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount || fallback);
    if (!Number.isFinite(value) || value <= 0) return setError("Enter the commission for this sale.");
    update((st) => ({
      ...st,
      affiliateSales: [...st.affiliateSales, { id: uid("sale"), programId: p!.id, creatorHandle: ledger!.creatorHandle!, commission: Math.round(value * 100) / 100, orderRef: order.trim() || undefined, at: new Date().toISOString(), source: "manual" }],
    }));
    toast("Sale recorded");
    setAmount("");
    setOrder("");
    setError(undefined);
    onClose();
  }

  return (
    <Sheet open={!!ledger} onClose={onClose} title={`Record a sale for ${ledger?.title ?? ""}`}>
      <form onSubmit={save} className="space-y-4" noValidate>
        <Field label="Commission ($)" error={error} hint={fallback ? `Program pays ${usd(fallback)} per sale` : undefined}>
          <input inputMode="decimal" className={inputCls} value={amount} placeholder={fallback ? String(fallback) : "0"} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} aria-invalid={!!error} />
        </Field>
        <Field label="Order number" optional>
          <input className={inputCls} value={order} onChange={(e) => setOrder(e.target.value)} placeholder="#1234" />
        </Field>
        <Button type="submit" className="w-full">Record sale</Button>
      </form>
    </Sheet>
  );
}

/** Creator side: a folder per business, each with the commission it owes you. */
export function CreatorPayments() {
  const { session, affiliateSales } = useStore();
  const all = usePrograms();
  const mineSales = affiliateSales.filter((s) => s.creatorHandle === session!.handle);
  const showingSample = mineSales.length === 0;
  const sales = showingSample ? sampleSales().map((s) => ({ ...s, creatorHandle: session!.handle })) : mineSales;
  const byBusiness = groupBy(sales, (s) => {
    const p = all.find((x) => x.id === s.programId) ?? SAMPLE_PROGRAMS.find((x) => x.id === s.programId);
    return p?.ownerHandle ?? "unknown";
  });
  const ledgers: Ledger[] = [...byBusiness].map(([owner, list]) => {
    const prof = profileByHandle(owner);
    const p = all.find((x) => x.id === list[0]!.programId);
    const brand = p?.brand ?? prof?.name ?? owner;
    return { key: owner, title: brand, sub: p?.name ?? "Affiliate program", avatar: { name: brand, tone: prof?.tone ?? "violet", square: true }, sales: list };
  });
  const totalDue = ledgers.reduce((t, l) => t + due(l.sales), 0);

  return (
    <section aria-label="Affiliate payments">
      <Summary due={totalDue} count={sales.length} label="Commission brands owe you" side="creator" />
      {showingSample && <p className="mb-3 text-[13px] text-muted">This is a sample. When you bring in sales through a brand&apos;s affiliate link, that brand gets its own folder here.</p>}
      {ledgers.length === 0 ? (
        <EmptyState icon={<Receipt className="h-5 w-5" />} title="No affiliate sales yet" body="Sales through your affiliate links show here, in a folder for each brand." />
      ) : (
        <ul className="space-y-3">{ledgers.map((l) => <LedgerCard key={l.key} l={l} side="creator" />)}</ul>
      )}
    </section>
  );
}

function Summary({ due: total, count, label, gateway, side }: { due: number; count: number; label: string; gateway?: boolean; side: "business" | "creator" }) {
  return (
    <div className="mb-4 rounded-[20px] bg-aurora p-4 text-on-accent">
      <p className="text-[13px] opacity-85">{label}</p>
      <p className="font-display text-3xl font-semibold tabular-nums">{usd(total)}</p>
      <p className="mt-1 text-[13px] opacity-85">{count} affiliate sale{count === 1 ? "" : "s"} in total</p>
      {side === "business" && (
        <p className="mt-2 text-[12px] opacity-85">
          {gateway
            ? "Sales through creators' links will sync from your payment gateway automatically once gateway tracking is switched on. Until then, record them here."
            : "Connect your payment gateway on your profile so sales through creators' links are tracked for you. Until then, record them here."}
        </p>
      )}
    </div>
  );
}
