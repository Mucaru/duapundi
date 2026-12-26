"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight } from "lucide-react";
import { listTransactions } from "@/lib/db/transactions";
import type { Category, Transaction, Wallet } from "@/types";
import { formatIDR, formatIDRShort, localISODate, parseLocalDate } from "@/lib/utils";
import { TripHomeCard } from "@/components/trip/trip-home-card";
import { StreakCard } from "@/components/summary/streak-card";
import { useStreak } from "@/hooks/use-streak";
import { BalanceCard } from "@/components/summary/balance-card";
import { BudgetWarningBanner } from "@/components/budget/budget-warning-banner";
import { TransactionList } from "@/components/transaction/transaction-list";
import { CategoryBadge } from "@/components/transaction/form-parts";
import { dateRangeToBounds, DATE_RANGE_LABELS, type DateRangeFilter } from "@/components/transaction/transaction-filters";

interface HomeViewProps {
  householdId: string;
  categories: Category[];
  wallets: Wallet[];
  members: { id: string; name: string }[];
  currentUserId: string | null;
  activeWallet: Wallet | null;
  dateRange: DateRangeFilter;
  onDateRangeChange: (r: DateRangeFilter) => void;
  onSelectTransaction: (t: Transaction) => void;
  onOpenBudget: () => void;
  onGoHistory: () => void;
  onGoStats: () => void;
  onAdd: () => void;
  onOpenTrip: (id: string) => void;
}

export function HomeView(props: HomeViewProps) {
  const { householdId, activeWallet, dateRange } = props;
  const walletId = activeWallet?.id ?? null;
  const tx = usePeriodTx(householdId, walletId, dateRange);
  const streak = useStreak(householdId);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start xl:gap-6">
      <div className="space-y-5 pt-8 sm:pt-10">
        <BalanceCard
          householdId={householdId}
          members={props.members}
          currentUserId={props.currentUserId}
          dateRange={dateRange}
          onDateRangeChange={props.onDateRangeChange}
          tx={tx}
          streak={streak}
        />

        <TripHomeCard householdId={householdId} onOpen={props.onOpenTrip} />

        <StreakCard streak={streak} onAdd={props.onAdd} />

        <BudgetWarningBanner householdId={householdId} onOpenBudget={props.onOpenBudget} />

        <div className="grid gap-5 md:grid-cols-2 md:items-start lg:hidden">
          <Insights tx={tx} dateRange={dateRange} />
          <TopCategories {...props} tx={tx} />
        </div>

        <Panel
          title="Transaksi terakhir"
          action={
            <button
              type="button"
              onClick={props.onGoHistory}
              className="tap-feedback flex items-center gap-1 text-xs font-bold text-primary"
            >
              Semua <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          <TransactionList
            householdId={householdId}
            categories={props.categories}
            wallets={props.wallets}
            members={props.members}
            currentUserId={props.currentUserId}
            dateFrom={null}
            dateTo={null}
            walletId={walletId}
            limit={6}
            onSelectTransaction={props.onSelectTransaction}
            emptyHint="Belum ada transaksi di akun ini. Tap tombol + buat catat yang pertama!"
          />
        </Panel>
      </div>

      {/* Kolom kanan — cuma desktop */}
      <div className="hidden gap-5 lg:sticky lg:top-6 lg:grid lg:pt-10">
        <Insights tx={tx} dateRange={dateRange} />
        <TopCategories {...props} tx={tx} />
      </div>
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`theme-surface rounded-[1.75rem] border border-border bg-surface p-4 sm:p-5 ${className ?? ""}`}>
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function usePeriodTx(householdId: string, walletId: string | null, dateRange: DateRangeFilter) {
  const { from, to } = dateRangeToBounds(dateRange);
  return useLiveQuery(
    () => listTransactions(householdId, { from, to, walletId }),
    [householdId, from, to, walletId]
  );
}

function TopCategories({
  tx,
  dateRange,
  categories,
  onGoStats,
}: HomeViewProps & { tx: Transaction[] | undefined }) {
  if (!tx) return null;

  const totals = new Map<string, number>();
  for (const t of tx) if (t.type === "expense") totals.set(t.category_id, (totals.get(t.category_id) ?? 0) + t.amount);
  const sum = [...totals.values()].reduce((a, b) => a + b, 0);
  const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const max = top[0]?.[1] ?? 0;

  return (
    <Panel
      title="Paling boros"
      action={
        <button type="button" onClick={onGoStats} className="tap-feedback flex items-center gap-1 text-xs font-bold text-primary">
          Statistik <ArrowRight className="h-3.5 w-3.5" />
        </button>
      }
    >
      {top.length === 0 ? (
        <p className="px-1 pb-1 text-sm text-ink-muted">Belum ada pengeluaran {DATE_RANGE_LABELS[dateRange].toLowerCase()}.</p>
      ) : (
        <ul className="space-y-3 px-1">
          {top.map(([catId, amount]) => {
            const cat = categories.find((c) => c.id === catId);
            return (
              <li key={catId} className="flex items-center gap-3">
                <CategoryBadge category={cat} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-ink">{cat?.name ?? "?"}</span>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-ink">{formatIDRShort(amount)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="bar-grow h-full rounded-full"
                        style={{ width: `${(amount / max) * 100}%`, backgroundColor: cat?.color ?? "var(--primary)" }}
                      />
                    </div>
                    <span className="w-8 text-right text-[11px] font-semibold tabular-nums text-ink-muted">
                      {Math.round((amount / sum) * 100)}%
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function Insights({ tx, dateRange }: { tx: Transaction[] | undefined; dateRange: DateRangeFilter }) {
  if (!tx) return null;

  const today = localISODate();
  const expenses = tx.filter((t) => t.type === "expense");
  const todaySpent = expenses.filter((t) => t.date === today).reduce((s, t) => s + t.amount, 0);
  const total = expenses.reduce((s, t) => s + t.amount, 0);

  let days = 1;
  if (dateRange === "this_month") days = new Date().getDate();
  else if (dateRange === "last_month") days = new Date(new Date().getFullYear(), new Date().getMonth(), 0).getDate();
  else if (expenses.length) {
    const first = parseLocalDate(expenses[expenses.length - 1].date).getTime();
    days = Math.max(1, Math.round((parseLocalDate(today).getTime() - first) / 86400000) + 1);
  }
  const avg = Math.round(total / days);
  const biggest = expenses.reduce<number>((m, t) => Math.max(m, t.amount), 0);

  const items = [
    { label: "Keluar hari ini", value: formatIDR(todaySpent) },
    { label: "Rata-rata / hari", value: formatIDR(avg) },
    { label: "Transaksi", value: `${tx.length}x` },
    { label: "Terbesar", value: formatIDRShort(biggest) },
  ];

  return (
    <div className="theme-surface grid grid-cols-2 gap-px overflow-hidden rounded-[1.75rem] border border-border bg-border">
      {items.map((it) => (
        <div key={it.label} className="bg-surface px-4 py-3">
          <p className="text-[11px] font-semibold text-ink-muted">{it.label}</p>
          <p className="mt-1 truncate font-display text-lg font-semibold tabular-nums text-ink">{it.value}</p>
        </div>
      ))}
    </div>
  );
}
