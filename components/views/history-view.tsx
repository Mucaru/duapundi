"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Category, Transaction, Wallet } from "@/types";
import { listTransactions } from "@/lib/db/transactions";
import { cn, formatIDR } from "@/lib/utils";
import { TransactionList } from "@/components/transaction/transaction-list";
import { TransactionFilterSheet } from "@/components/transaction/transaction-filter-sheet";
import { DATE_RANGE_LABELS, dateRangeToBounds, type DateRangeFilter } from "@/components/transaction/transaction-filters";
import { PageHeader } from "./page-header";

interface HistoryViewProps {
  householdId: string;
  categories: Category[];
  wallets: Wallet[];
  members: { id: string; name: string }[];
  currentUserId: string | null;
  activeWallet: Wallet | null;
  dateRange: DateRangeFilter;
  onDateRangeChange: (r: DateRangeFilter) => void;
  categoryFilter: string | null;
  onCategoryChange: (v: string | null) => void;
  userFilter: string | null;
  onUserFilterChange: (v: string | null) => void;
  onSelectTransaction: (t: Transaction) => void;
}

export function HistoryView(props: HistoryViewProps) {
  const [search, setSearch] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const { from, to } = dateRangeToBounds(props.dateRange);
  const walletId = props.activeWallet?.id ?? null;
  const extraCount = [props.categoryFilter, props.userFilter].filter((v) => v !== null).length;

  const tx = useLiveQuery(
    () =>
      listTransactions(props.householdId, {
        from,
        to,
        walletId,
        categoryId: props.categoryFilter,
        userId: props.userFilter,
      }),
    [props.householdId, from, to, walletId, props.categoryFilter, props.userFilter]
  );
  const income = (tx ?? []).filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = (tx ?? []).filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  const activeCat = props.categories.find((c) => c.id === props.categoryFilter);
  const activeUser = props.members.find((m) => m.id === props.userFilter);

  return (
    <div>
      <PageHeader title="Riwayat" subtitle={props.activeWallet ? `Akun ${props.activeWallet.name}` : undefined} />

      <div className="sticky top-0 z-20 -mx-4 bg-background/85 px-4 pb-3 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex gap-2">
          <label className="theme-surface flex h-11 flex-1 items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 focus-within:border-primary">
            <Search className="h-4 w-4 shrink-0 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari catatan, kategori, nominal…"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted/80"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Hapus pencarian" className="text-ink-muted">
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            aria-label="Filter & export"
            className={cn(
              "tap-feedback relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border",
              extraCount > 0 ? "border-ink bg-ink text-background" : "border-border bg-surface text-ink"
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {extraCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent-warm text-[10px] font-bold text-primary-foreground">
                {extraCount}
              </span>
            )}
          </button>
        </div>

        <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto">
          {(Object.keys(DATE_RANGE_LABELS) as DateRangeFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => props.onDateRangeChange(key)}
              className={cn(
                "tap-feedback shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold",
                props.dateRange === key ? "bg-primary text-primary-foreground" : "bg-surface-muted text-ink-muted"
              )}
            >
              {DATE_RANGE_LABELS[key]}
            </button>
          ))}
          {activeCat && (
            <ActiveChip label={activeCat.name} onClear={() => props.onCategoryChange(null)} />
          )}
          {activeUser && (
            <ActiveChip
              label={activeUser.id === props.currentUserId ? "Kamu" : activeUser.name}
              onClear={() => props.onUserFilterChange(null)}
            />
          )}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-income-soft px-4 py-3">
          <p className="text-[11px] font-semibold text-income">Pemasukan</p>
          <p className="mt-0.5 truncate font-bold tabular-nums text-ink">{formatIDR(income)}</p>
        </div>
        <div className="rounded-2xl bg-expense-soft px-4 py-3">
          <p className="text-[11px] font-semibold text-expense">Pengeluaran</p>
          <p className="mt-0.5 truncate font-bold tabular-nums text-ink">{formatIDR(expense)}</p>
        </div>
      </div>

      <div className="theme-surface rounded-[1.75rem] border border-border bg-surface p-2 sm:p-3">
        <TransactionList
          householdId={props.householdId}
          categories={props.categories}
          wallets={props.wallets}
          members={props.members}
          currentUserId={props.currentUserId}
          dateFrom={from}
          dateTo={to}
          categoryId={props.categoryFilter}
          userFilter={props.userFilter}
          walletId={walletId}
          search={search}
          onSelectTransaction={props.onSelectTransaction}
        />
      </div>

      <TransactionFilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        householdId={props.householdId}
        activeWallet={props.activeWallet}
        categories={props.categories}
        allWallets={props.wallets}
        members={props.members}
        currentUserId={props.currentUserId}
        dateRange={props.dateRange}
        onDateRangeChange={props.onDateRangeChange}
        categoryId={props.categoryFilter}
        onCategoryChange={props.onCategoryChange}
        userFilter={props.userFilter}
        onUserFilterChange={props.onUserFilterChange}
      />
    </div>
  );
}

function ActiveChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="tap-feedback flex shrink-0 items-center gap-1 rounded-full border border-ink/20 bg-surface px-3 py-1.5 text-xs font-bold text-ink"
      aria-label={`Hapus filter ${label}`}
    >
      {label}
      <X className="h-3 w-3" />
    </button>
  );
}
