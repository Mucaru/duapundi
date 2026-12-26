"use client";

import { useState } from "react";
import { ArrowLeft, Check, MapPin, Pencil, Plus, Receipt, Share2, Trash2 } from "lucide-react";
import type { Category, Transaction, Trip, TripItem, Wallet } from "@/types";
import type { TripData } from "@/hooks/use-trips";
import { createTripItemsLocal, deleteTripItemLocal, updateTripItemLocal } from "@/lib/db/trips";
import {
  costType, countdownLabel, dateRangeLabel, dayDate, daysBetween, durationLabel, sortPlan,
  tripDays, tripMoney, tripPhase, tripShareText, type TripMoney,
} from "@/lib/trip";
import { cn, formatIDR, formatIDRShort, localISODate, parseLocalDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { cheerMascot } from "@/components/mascot/mascot";
import { Panel } from "@/components/views/home-view";
import { fieldClass, Meter } from "./fields";
import { netDebt, type SplitMember } from "@/lib/split";
import { TripSavings } from "./trip-savings";
import { TripItemSheet } from "./trip-item-sheet";
import { TripSpendSheet } from "./trip-spend-sheet";

type Section = "plan" | "budget" | "packing";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "plan", label: "Rencana" },
  { id: "budget", label: "Budget" },
  { id: "packing", label: "Bawaan" },
];

interface TripDetailProps {
  data: TripData;
  txById: Map<string, Transaction>;
  categories: Category[];
  activeWallet: Wallet | null;
  userId: string;
  members: SplitMember[];
  onBack: () => void;
  onEdit: () => void;
  onOpenTx: (tx: Transaction) => void;
}

export function TripDetail({ data: { trip, items, savings }, txById, categories, activeWallet, userId, members, onBack, onEdit, onOpenTx }: TripDetailProps) {
  const [section, setSection] = useState<Section>("plan");
  const [editor, setEditor] = useState<{ item: TripItem | null; day: number | null } | null>(null);
  const [spend, setSpend] = useState<{ item: TripItem | null } | null>(null);
  const [copied, setCopied] = useState(false);

  const money = tripMoney(items, txById);
  const txOf = (i: TripItem) => (i.transaction_id ? txById.get(i.transaction_id) : undefined);
  const packing = items.filter((i) => i.kind === "packing").sort((a, b) => a.created_at.localeCompare(b.created_at));
  const over = trip.budget_amount > 0 && money.projected > trip.budget_amount;

  const other = members.length === 2 ? members.find((m) => m.id !== userId) : undefined;
  const tripTxs = items.flatMap((i) => txOf(i) ?? []);
  const debt = other ? netDebt(tripTxs, [], userId, other.id) : 0;
  const debtNote = !other || debt === 0 ? null : debt > 0 ? `Dari trip ini ${other.name} utang ${formatIDR(debt)} ke kamu.` : `Dari trip ini kamu utang ${formatIDR(-debt)} ke ${other.name}.`;

  async function share() {
    const text = tripShareText(trip, items);
    try {
      if (navigator.share) {
        await navigator.share({ title: trip.name, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Dibatalin user / izin ditolak: gak ada yang perlu dilakukan
    }
  }

  return (
    <div className="space-y-5">
      <section className="theme-card-shell shadow-lift rounded-[2rem] p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <HeroButton label="Kembali ke daftar liburan" onClick={onBack}><ArrowLeft className="h-4 w-4" /></HeroButton>
          <div className="flex items-center gap-2">
            <span aria-live="polite" className="text-xs font-semibold">{copied ? "Kesalin!" : ""}</span>
            <HeroButton label="Bagikan rencana" onClick={share}><Share2 className="h-4 w-4" /></HeroButton>
            <HeroButton label="Ubah liburan" onClick={onEdit}><Pencil className="h-4 w-4" /></HeroButton>
          </div>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="break-words font-display text-[1.75rem] font-semibold leading-tight">{trip.name}</h1>
            <p className="mt-1 text-sm text-hero-ink/75">{[trip.destination, durationLabel(trip)].filter(Boolean).join(" · ")}</p>
            <p className="text-sm text-hero-ink/75">{dateRangeLabel(trip)}</p>
          </div>
          <span className="shrink-0 rounded-full bg-hero-ink px-3 py-1.5 text-xs font-bold text-hero">{countdownLabel(trip)}</span>
        </div>
        {trip.note && <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-hero-ink/10 px-3.5 py-2.5 text-sm">{trip.note}</p>}
        {trip.budget_amount > 0 && (
          <div className="mt-4">
            <div className="flex justify-between text-xs font-semibold text-hero-ink/80">
              <span>Kepakai {formatIDR(money.actual)}</span>
              <span>dari {formatIDR(trip.budget_amount)}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-hero-ink/15">
              <div
                className={cn("bar-grow h-full rounded-full", over ? "bg-accent-warm" : "bg-hero-ink")}
                style={{ width: `${Math.min(100, (money.actual / trip.budget_amount) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </section>

      <div role="tablist" aria-label="Bagian liburan" className="grid grid-cols-3 rounded-2xl bg-surface-muted p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            onClick={() => setSection(s.id)}
            className={cn("rounded-xl py-2.5 text-sm font-bold transition-colors", section === s.id ? "shadow-soft bg-surface text-ink" : "text-ink-muted")}
          >
            {s.label}
            {s.id === "packing" && packing.length > 0 && (
              <span className="ml-1 text-xs tabular-nums text-ink-muted">{packing.filter((i) => i.is_done).length}/{packing.length}</span>
            )}
          </button>
        ))}
      </div>

      {section === "plan" && (
        <PlanSection trip={trip} items={items} txOf={txOf} onAdd={(day) => setEditor({ item: null, day })} onEdit={(item) => setEditor({ item, day: item.day_index })} />
      )}
      {section === "budget" && <BudgetSection
          trip={trip} money={money} over={over} saved={savings.reduce((s, x) => s + x.amount, 0)}
          debtNote={debtNote}
          savingsPanel={<TripSavings trip={trip} savings={savings} target={trip.budget_amount || money.projected} members={members} userId={userId} />}
          onEdit={onEdit} onSpend={() => setSpend({ item: null })} />}
      {section === "packing" && <PackingSection trip={trip} items={packing} />}

      {editor && (
        <TripItemSheet
          trip={trip}
          item={editor.item}
          dayIndex={editor.day}
          tx={editor.item ? txOf(editor.item) : undefined}
          onClose={() => setEditor(null)}
          onSpend={(item) => {
            setEditor(null);
            setSpend({ item });
          }}
          onOpenTx={(tx) => {
            setEditor(null);
            onOpenTx(tx);
          }}
        />
      )}
      {spend && (
        <TripSpendSheet trip={trip} item={spend.item} categories={categories} activeWallet={activeWallet} userId={userId} members={members} onClose={() => setSpend(null)} />
      )}
    </div>
  );
}

function HeroButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="tap-feedback flex h-10 w-10 items-center justify-center rounded-full bg-hero-ink/12 hover:bg-hero-ink/20">
      {children}
    </button>
  );
}

function PlanSection({
  trip, items, txOf, onAdd, onEdit,
}: {
  trip: Trip;
  items: TripItem[];
  txOf: (i: TripItem) => Transaction | undefined;
  onAdd: (day: number | null) => void;
  onEdit: (item: TripItem) => void;
}) {
  const total = tripDays(trip);
  const today = localISODate();
  const plan = items.filter((i) => i.kind === "plan");
  // Hari yang kepotong (liburan dipendekin) balik ke "umum", gak hilang.
  const groups: { day: number | null; items: TripItem[] }[] = [
    { day: null, items: sortPlan(plan.filter((i) => i.day_index === null || i.day_index >= total)) },
    ...Array.from({ length: total }, (_, d) => ({ day: d, items: sortPlan(plan.filter((i) => i.day_index === d)) })),
  ];

  function jump(day: number | null) {
    document.getElementById(`trip-day-${day ?? "umum"}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div>
      <nav aria-label="Lompat ke hari" className="no-scrollbar sticky top-0 z-20 -mx-4 flex gap-1.5 overflow-x-auto bg-background/85 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6">
        {groups.map((g) => {
          const isToday = g.day !== null && dayDate(trip, g.day) === today;
          return (
            <button
              key={g.day ?? "umum"}
              type="button"
              onClick={() => jump(g.day)}
              className={cn("tap-feedback shrink-0 rounded-full px-3.5 py-2 text-xs font-bold", isToday ? "bg-primary text-primary-foreground" : "bg-surface-muted text-ink-muted")}
            >
              {g.day === null ? "Umum" : `Hari ${g.day + 1}`}
            </button>
          );
        })}
      </nav>

      <div className="mt-2 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        {groups.map((g) => {
          const est = g.items.reduce((s, i) => s + (txOf(i)?.amount ?? i.est_cost), 0);
          return (
            <section key={g.day ?? "umum"} id={`trip-day-${g.day ?? "umum"}`} className="theme-surface scroll-mt-16 rounded-[1.75rem] border border-border bg-surface p-4">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 className="font-display text-lg font-semibold text-ink">
                  {g.day === null ? "Persiapan & umum" : `Hari ${g.day + 1}`}
                  {g.day !== null && (
                    <span className="ml-2 font-sans text-xs font-semibold text-ink-muted">
                      {parseLocalDate(dayDate(trip, g.day)).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" })}
                    </span>
                  )}
                </h2>
                {est > 0 && <span className="shrink-0 text-xs font-bold tabular-nums text-ink-muted">{formatIDRShort(est)}</span>}
              </div>
              {g.items.length > 0 && (
                <ul className="mt-2 divide-y divide-border">
                  {g.items.map((i) => (
                    <PlanRow key={i.id} item={i} tx={txOf(i)} onEdit={() => onEdit(i)} />
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => onAdd(g.day)}
                className="tap-feedback mt-2 flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border text-xs font-bold text-ink-muted hover:text-ink"
              >
                <Plus className="h-4 w-4" />
                {g.items.length > 0 ? "Tambah" : g.day === null ? "Tiket, hotel, dan lainnya" : "Mau ngapain hari ini?"}
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function CheckButton({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={label} onClick={onClick} className="tap-feedback flex h-11 w-9 shrink-0 items-center justify-center">
      <span className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2", done ? "border-primary bg-primary text-primary-foreground" : "border-ink-muted/50")}>
        {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

function PlanRow({ item, tx, onEdit }: { item: TripItem; tx: Transaction | undefined; onEdit: () => void }) {
  const Icon = costType(item.cost_type).icon;
  return (
    <li className="flex items-center gap-1 py-1.5">
      <CheckButton done={item.is_done} label={`Selesai: ${item.title}`} onClick={() => updateTripItemLocal(item.id, { is_done: !item.is_done })} />
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left">
        <span className="min-w-0 flex-1">
          <span className={cn("block break-words text-sm font-semibold", item.is_done ? "text-ink-muted line-through" : "text-ink")}>{item.title}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{[item.time, item.location, item.note].filter(Boolean).join(" · ") || costType(item.cost_type).label}</span>
          </span>
        </span>
        {(tx || item.est_cost > 0) && (
          <span className="shrink-0 text-right">
            <span className="block text-sm font-bold tabular-nums text-ink">{formatIDRShort(tx?.amount ?? item.est_cost)}</span>
            <span className={cn("block text-[11px] font-semibold", tx ? "text-income" : "text-ink-muted")}>{tx ? "dibayar" : "perkiraan"}</span>
          </span>
        )}
      </button>
      {item.location && (
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buka ${item.location} di Maps`}
          className="tap-feedback flex h-11 w-10 shrink-0 items-center justify-center text-primary"
        >
          <MapPin className="h-4 w-4" />
        </a>
      )}
    </li>
  );
}

function BudgetSection({ trip, money, over, saved, debtNote, savingsPanel, onEdit, onSpend }: { trip: Trip; money: TripMoney; over: boolean; saved: number; debtNote: string | null; savingsPanel: React.ReactNode; onEdit: () => void; onSpend: () => void }) {
  const today = localISODate();
  const phase = tripPhase(trip, today);
  const budget = trip.budget_amount;
  const left = budget - money.actual;
  const target = budget || money.projected;
  const max = Math.max(1, ...money.byType.map((b) => Math.max(b.planned, b.actual)));

  const tiles: { label: string; value: string; bad?: boolean }[] = [
    { label: "Total rencana", value: formatIDR(money.planned) },
    { label: "Udah dibayar", value: formatIDR(money.actual) },
    { label: "Perkiraan akhir", value: formatIDR(money.projected), bad: over },
    { label: "Per orang", value: formatIDR(Math.round(money.projected / trip.travelers)) },
  ];

  let tip: string | null = null;
  if (budget > 0 && over) tip = `Perkiraannya lewat ${formatIDR(money.projected - budget)} dari budget. Coba pangkas rencana atau naikin budget.`;
  else if (phase === "ongoing" && budget > 0) {
    const days = daysBetween(today, trip.end_date) + 1;
    tip = `Sisa ${formatIDR(left)} buat ${days} hari, sekitar ${formatIDR(Math.round(left / days))} per hari.`;
  } else if (phase === "upcoming" && target > money.actual + saved) {
    const weeks = Math.max(1, Math.ceil(daysBetween(today, trip.start_date) / 7));
    tip = `Kurang ${formatIDR(target - money.actual - saved)} lagi. Sisihin ${formatIDR(Math.ceil((target - money.actual - saved) / weeks))} per minggu sampai berangkat.`;
  } else if (phase === "past" && budget > 0) {
    tip = left >= 0 ? `Liburan kelar, hemat ${formatIDR(left)} dari budget!` : `Liburan kelar, lewat ${formatIDR(-left)} dari budget.`;
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map((t) => (
            <div key={t.label} className="theme-surface rounded-[1.35rem] border border-border bg-surface px-4 py-3.5">
              <p className="text-[11px] font-semibold text-ink-muted">{t.label}</p>
              <p className={cn("mt-1 truncate text-base font-bold tabular-nums", t.bad ? "text-expense" : "text-ink")}>{t.value}</p>
            </div>
          ))}
        </div>
        {tip && <p className={cn("rounded-2xl px-4 py-3 text-sm font-semibold text-ink", over ? "bg-expense-soft" : "bg-income-soft")}>{tip}</p>}
        {debtNote && <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm font-semibold text-ink">{debtNote} <span className="font-medium text-ink-muted">Lunasin di Akun, menu Patungan.</span></p>}
        <div className="flex gap-2">
          <Button className="flex-1" onClick={onSpend}><Receipt className="h-4 w-4" /> Pengeluaran dadakan</Button>
          {budget === 0 && <Button variant="outline" onClick={onEdit}>Pasang budget</Button>}
        </div>
        {savingsPanel}
      </div>
      <Panel title="Per jenis biaya">
        {money.byType.length === 0 ? (
          <p className="px-1 pb-1 text-sm text-ink-muted">Isi perkiraan biaya di tab Rencana, nanti rinciannya muncul di sini.</p>
        ) : (
          <ul className="space-y-4 px-1">
            {money.byType.map((b) => {
              const c = costType(b.id);
              return (
                <li key={b.id}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-semibold text-ink"><c.icon className="h-4 w-4 text-ink-muted" />{c.label}</span>
                    <span className="text-xs font-semibold tabular-nums text-ink-muted">
                      <span className="text-sm font-bold text-ink">{formatIDRShort(b.actual)}</span> / {formatIDRShort(b.planned)}
                    </span>
                  </div>
                  <div className="mt-1.5" style={{ width: `${Math.max(12, (Math.max(b.planned, b.actual) / max) * 100)}%` }}>
                    <Meter value={b.actual} max={b.planned || b.actual} over={b.actual > b.planned} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 px-1 text-[11px] text-ink-muted">Angka kiri udah dibayar, kanan rencananya.</p>
      </Panel>
    </div>
  );
}

const PACKING_TEMPLATE = [
  "KTP & dompet", "Tiket & bukti booking", "Charger & power bank", "Baju ganti", "Baju dalam", "Peralatan mandi",
  "Obat pribadi", "Sunscreen", "Jaket", "Sandal", "Uang tunai", "Kantong baju kotor",
];

function PackingSection({ trip, items }: { trip: Trip; items: TripItem[] }) {
  const [text, setText] = useState("");
  const have = new Set(items.map((i) => i.title.toLowerCase()));
  const missing = PACKING_TEMPLATE.filter((t) => !have.has(t.toLowerCase()));

  function add(titles: string[]) {
    return createTripItemsLocal(
      titles.map((title) => ({
        household_id: trip.household_id, trip_id: trip.id, kind: "packing" as const, title,
        day_index: null, time: null, location: null, note: null, cost_type: "other" as const,
        est_cost: 0, is_done: false, transaction_id: null,
      }))
    );
  }

  async function toggle(item: TripItem) {
    await updateTripItemLocal(item.id, { is_done: !item.is_done });
    if (!item.is_done && items.every((i) => i.is_done || i.id === item.id)) {
      cheerMascot({ mood: "starry", line: "Bawaan lengkap, siap berangkat!" });
    }
  }

  return (
    <Panel title="Barang bawaan">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (!t) return;
          setText("");
          void add([t]);
        }}
      >
        <input aria-label="Barang yang mau dibawa" maxLength={80} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tambah barang…" className={fieldClass} />
        <Button type="submit" size="icon" aria-label="Tambah barang" className="h-12 w-12 shrink-0" disabled={!text.trim()}><Plus className="h-5 w-5" /></Button>
      </form>
      {missing.length > 0 && (
        <button type="button" onClick={() => add(missing)} className="tap-feedback mt-2 h-11 px-1 text-xs font-bold text-primary">
          + Isi {missing.length} barang yang biasa dibawa
        </button>
      )}
      <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.id} className="flex items-center border-b border-border">
            <CheckButton done={i.is_done} label={i.title} onClick={() => toggle(i)} />
            <span className={cn("min-w-0 flex-1 break-words px-1 text-sm font-semibold", i.is_done ? "text-ink-muted line-through" : "text-ink")}>{i.title}</span>
            <button type="button" aria-label={`Hapus ${i.title}`} onClick={() => deleteTripItemLocal(i.id)} className="flex h-11 w-10 items-center justify-center text-ink-muted hover:text-danger">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
