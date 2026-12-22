"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { PiggyBank, TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { Category, TransactionType, Wallet } from "@/types";
import { listTransactions } from "@/lib/db/transactions";
import { cn, formatIDR, formatIDRShort, localISODate, parseLocalDate } from "@/lib/utils";
import { CategoryBadge, TypeToggle } from "@/components/transaction/form-parts";
import { DATE_RANGE_LABELS, dateRangeToBounds, type DateRangeFilter } from "@/components/transaction/transaction-filters";
import { useBudgetStatus } from "@/hooks/use-budget-alerts";
import { PageHeader } from "./page-header";
import { Panel } from "./home-view";

interface StatsViewProps {
  householdId: string;
  categories: Category[];
  members: { id: string; name: string }[];
  currentUserId: string | null;
  activeWallet: Wallet | null;
  dateRange: DateRangeFilter;
  onDateRangeChange: (r: DateRangeFilter) => void;
  onOpenBudget: () => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Periode pembanding yang adil: "bulan ini s/d tgl N" vs "bulan lalu s/d tgl N". */
function comparisonBounds(range: DateRangeFilter): { from: string; to: string; label: string } | null {
  const now = new Date();
  if (range === "this_month") {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    const day = Math.min(now.getDate(), lastDay);
    return {
      from: `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}-01`,
      to: `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}-${pad(day)}`,
      label: `periode sama bulan lalu`,
    };
  }
  if (range === "last_month") {
    const prev = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() - 1, 0).getDate();
    return {
      from: `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}-01`,
      to: `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}-${pad(lastDay)}`,
      label: "2 bulan lalu",
    };
  }
  return null;
}

export function StatsView(props: StatsViewProps) {
  const [type, setType] = useState<TransactionType>("expense");
  const { from, to } = dateRangeToBounds(props.dateRange);
  const walletId = props.activeWallet?.id ?? null;
  const cmp = comparisonBounds(props.dateRange);
  const budgets = useBudgetStatus(props.householdId);

  const tx = useLiveQuery(
    () => listTransactions(props.householdId, { from, to, walletId }),
    [props.householdId, from, to, walletId]
  );
  const prevTx = useLiveQuery(
    () => (cmp ? listTransactions(props.householdId, { from: cmp.from, to: cmp.to, walletId }) : Promise.resolve([])),
    [props.householdId, cmp?.from, cmp?.to, walletId]
  );

  const ofType = (tx ?? []).filter((t) => t.type === type);
  const total = ofType.reduce((s, t) => s + t.amount, 0);
  const prevTotal = (prevTx ?? []).filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  const delta = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;

  // Per kategori
  const byCat = new Map<string, { amount: number; count: number }>();
  for (const t of ofType) {
    const cur = byCat.get(t.category_id) ?? { amount: 0, count: 0 };
    cur.amount += t.amount;
    cur.count += 1;
    byCat.set(t.category_id, cur);
  }
  const ranked = [...byCat.entries()].sort((a, b) => b[1].amount - a[1].amount);
  const maxCat = ranked[0]?.[1].amount ?? 0;

  // Per orang
  const byUser = props.members
    .map((m) => ({ ...m, total: ofType.filter((t) => t.user_id === m.id).reduce((s, t) => s + t.amount, 0) }))
    .sort((a, b) => b.total - a.total);

  const goodDirection = type === "expense" ? (delta ?? 0) <= 0 : (delta ?? 0) >= 0;

  return (
    <div className="space-y-5">
      <PageHeader title="Statistik" subtitle={props.activeWallet ? `Akun ${props.activeWallet.name}` : undefined} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(Object.keys(DATE_RANGE_LABELS) as DateRangeFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => props.onDateRangeChange(key)}
              className={cn(
                "tap-feedback rounded-full px-3.5 py-1.5 text-xs font-bold",
                props.dateRange === key ? "bg-primary text-primary-foreground" : "bg-surface-muted text-ink-muted"
              )}
            >
              {DATE_RANGE_LABELS[key]}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-72">
          <TypeToggle value={type} onChange={setType} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
          {/* Hero number */}
          <section className="theme-surface rounded-[1.75rem] border border-border bg-surface p-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
              Total {type === "expense" ? "pengeluaran" : "pemasukan"} · {DATE_RANGE_LABELS[props.dateRange]}
            </p>
            <p key={`${type}-${total}`} className="animate-number mt-2 font-display text-[2.4rem] font-semibold leading-none tabular-nums text-ink">
              {formatIDR(total)}
            </p>
            {cmp && (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                {delta === null ? (
                  <>
                    <Minus className="h-3.5 w-3.5" /> Belum ada data pembanding
                  </>
                ) : (
                  <>
                    <span
                      className={cn(
                        "flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold",
                        goodDirection ? "bg-income-soft text-income" : "bg-expense-soft text-expense"
                      )}
                    >
                      {delta > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : delta < 0 ? <TrendingDown className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                      {delta > 0 ? "+" : ""}
                      {delta}%
                    </span>
                    vs {cmp.label} ({formatIDRShort(prevTotal)})
                  </>
                )}
              </p>
            )}
            {props.dateRange !== "all" && (
              <DailyChart
                tx={ofType.map((t) => ({ date: t.date, amount: t.amount }))}
                from={from!}
                to={to}
                tone={type}
              />
            )}
          </section>

          {props.members.length > 1 && total > 0 && (
            <Panel title="Per orang">
              <ul className="space-y-3 px-1">
                {byUser.map((m) => (
                  <li key={m.id}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-ink">{m.id === props.currentUserId ? "Kamu" : m.name}</span>
                      <span className="font-bold tabular-nums text-ink">
                        {formatIDR(m.total)}{" "}
                        <span className="text-xs font-semibold text-ink-muted">{Math.round((m.total / total) * 100)}%</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                      <div className="bar-grow h-full rounded-full bg-primary" style={{ width: `${(m.total / total) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="space-y-5">
          <Panel title="Per kategori">
            {ranked.length === 0 ? (
              <p className="px-1 pb-1 text-sm text-ink-muted">Belum ada data di periode ini.</p>
            ) : (
              <ul className="space-y-3.5 px-1">
                {ranked.map(([catId, v]) => {
                  const cat = props.categories.find((c) => c.id === catId);
                  const pct = Math.round((v.amount / total) * 100);
                  return (
                    <li key={catId} className="flex items-center gap-3" title={`${cat?.name ?? "?"}: ${formatIDR(v.amount)} (${pct}%) · ${v.count} transaksi`}>
                      <CategoryBadge category={cat} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-ink">{cat?.name ?? "?"}</span>
                          <span className="shrink-0 text-sm font-bold tabular-nums text-ink">{formatIDR(v.amount)}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={cn("bar-grow h-full rounded-full", type === "expense" ? "bg-primary" : "bg-income")}
                            style={{ width: `${(v.amount / maxCat) * 100}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-ink-muted">
                          {pct}% · {v.count} transaksi · rata-rata {formatIDRShort(Math.round(v.amount / v.count))}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title="Budget bulan ini"
            action={
              <button type="button" onClick={props.onOpenBudget} className="tap-feedback text-xs font-bold text-primary">
                Kelola
              </button>
            }
          >
            {!budgets || budgets.length === 0 ? (
              <button
                type="button"
                onClick={props.onOpenBudget}
                className="tap-feedback flex w-full items-center gap-3 rounded-2xl border border-dashed border-border px-4 py-4 text-left"
              >
                <PiggyBank className="h-5 w-5 text-primary" />
                <span className="text-sm text-ink-muted">Belum ada budget. Pasang batas per kategori biar Cemong bisa ngingetin.</span>
              </button>
            ) : (
              <ul className="space-y-3.5 px-1">
                {budgets.map((b) => {
                  const over = b.pct >= 1;
                  const warn = b.pct >= 0.8;
                  return (
                    <li key={b.categoryId}>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-semibold text-ink">{b.name}</span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-muted">
                          <span className={cn("text-sm font-bold", over ? "text-expense" : "text-ink")}>{formatIDRShort(b.spent)}</span> / {formatIDRShort(b.limit)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={cn("bar-grow h-full rounded-full", over ? "bg-expense" : warn ? "bg-accent-warm" : "bg-income")}
                          style={{ width: `${Math.min(100, b.pct * 100)}%` }}
                        />
                      </div>
                      <p className={cn("mt-1 text-[11px] font-semibold", over ? "text-expense" : "text-ink-muted")}>
                        {over ? `Lewat ${formatIDR(b.spent - b.limit)}` : `Sisa ${formatIDR(b.limit - b.spent)} · ${Math.round(b.pct * 100)}% kepakai`}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

/** Kolom harian — satu seri, satu hue; tap/hover kolom buat lihat angkanya. */
function DailyChart({
  tx,
  from,
  to,
  tone,
}: {
  tx: { date: string; amount: number }[];
  from: string;
  to: string | null;
  tone: TransactionType;
}) {
  const [active, setActive] = useState<string | null>(null);
  const start = parseLocalDate(from);
  const end = to ? parseLocalDate(to) : new Date(start.getFullYear(), start.getMonth() + 1, 0);
  const today = localISODate();

  const perDay = new Map<string, number>();
  for (const t of tx) perDay.set(t.date, (perDay.get(t.date) ?? 0) + t.amount);
  const days: { iso: string; day: number; amount: number; future: boolean }[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const iso = localISODate(d);
    days.push({
      iso,
      day: d.getDate(),
      amount: perDay.get(iso) ?? 0,
      future: iso > today,
    });
  }
  const max = Math.max(...days.map((d) => d.amount), 1);
  const shown = days.find((d) => d.iso === active);

  return (
    <div className="mt-5">
      <div className="mb-2 flex h-5 items-baseline justify-between text-[11px] font-semibold text-ink-muted">
        {shown ? (
          <span className="text-ink">
            {parseLocalDate(shown.iso).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })} ·{" "}
            <span className="font-bold tabular-nums">{formatIDR(shown.amount)}</span>
          </span>
        ) : (
          <span>Per hari · tap kolom buat detail</span>
        )}
        <span className="tabular-nums">maks {formatIDRShort(max === 1 ? 0 : max)}</span>
      </div>
      <div
        className="flex h-28 items-end gap-[2px] border-b border-border"
        onMouseLeave={() => setActive(null)}
        role="img"
        aria-label={`Grafik ${tone === "expense" ? "pengeluaran" : "pemasukan"} harian`}
      >
        {days.map((d) => (
          <button
            key={d.iso}
            type="button"
            onMouseEnter={() => setActive(d.iso)}
            onFocus={() => setActive(d.iso)}
            onClick={() => setActive((a) => (a === d.iso ? null : d.iso))}
            className="group flex h-full min-w-0 flex-1 items-end"
            aria-label={`Tanggal ${d.day}: ${formatIDR(d.amount)}`}
          >
            <span
              className={cn(
                "col-grow block w-full rounded-t-[4px] transition-opacity",
                d.amount === 0 ? "h-[2px] bg-border" : tone === "expense" ? "bg-primary" : "bg-income",
                active && active !== d.iso && "opacity-35",
                d.future && "opacity-30"
              )}
              style={d.amount ? { height: `${Math.max(4, (d.amount / max) * 100)}%` } : undefined}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] font-semibold tabular-nums text-ink-muted">
        <span>{days[0]?.day}</span>
        <span>{days[Math.floor(days.length / 2)]?.day}</span>
        <span>{days[days.length - 1]?.day}</span>
      </div>
    </div>
  );
}
