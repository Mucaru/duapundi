"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Flame } from "lucide-react";
import { db } from "@/lib/db/schema";
import { formatIDR, cn, localISODate, shiftDays } from "@/lib/utils";
import { Mascot, type MascotMood } from "@/components/mascot/mascot";
import { useBudgetStatus } from "@/hooks/use-budget-alerts";
import { DATE_RANGE_LABELS, type DateRangeFilter } from "@/components/transaction/transaction-filters";
import type { Transaction } from "@/types";

interface BalanceCardProps {
  householdId: string;
  members: { id: string; name: string }[];
  currentUserId: string | null;
  dateRange: DateRangeFilter;
  onDateRangeChange: (r: DateRangeFilter) => void;
  /** Transaksi periode aktif — di-query SEKALI di parent, dibagi ke
   *  beberapa kartu (hemat live query). */
  tx: Transaction[] | undefined;
}

export function BalanceCard({
  householdId,
  members,
  currentUserId,
  dateRange,
  onDateRangeChange,
  tx: filteredTx,
}: BalanceCardProps) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const budgets = useBudgetStatus(householdId);

  const income = (filteredTx ?? []).filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = (filteredTx ?? []).filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;
  const usedPct = income > 0 ? Math.min(100, Math.round((expense / income) * 100)) : expense > 0 ? 100 : 0;

  const expenseByUser = members
    .map((m) => ({
      ...m,
      total: (filteredTx ?? []).filter((t) => t.type === "expense" && t.user_id === m.id).reduce((s, t) => s + t.amount, 0),
    }))
    .sort((a, b) => b.total - a.total);

  // Streak SENGAJA gak ikut filter — rekor pencatatan harian absolut.
  const since = shiftDays(localISODate(), -60);
  const recentDates = useLiveQuery(
    async () => {
      const rows = await db.transactions
        .where("household_id")
        .equals(householdId)
        .filter((t) => t.deleted_at === null && t.date >= since)
        .toArray();
      return new Set(rows.map((t) => t.date));
    },
    [householdId, since]
  );
  const streakDays = (() => {
    if (!recentDates) return 0;
    let cursor = localISODate();
    // Belum nyatet hari ini gak mutusin streak — hitung dari kemarin.
    if (!recentDates.has(cursor)) cursor = shiftDays(cursor, -1);
    let n = 0;
    while (recentDates.has(cursor)) {
      n += 1;
      cursor = shiftDays(cursor, -1);
    }
    return n;
  })();

  const hour = new Date().getHours();
  const overBudget = (budgets ?? []).some((b) => b.pct >= 1);
  const mood: MascotMood =
    overBudget || (expense > income && income > 0)
      ? "worried"
      : hour >= 22 || hour < 5
        ? "sleepy"
        : balance > 0
          ? "happy"
          : "calm";

  const lines: string[] = [];
  if (streakDays >= 2) lines.push(`${streakDays} hari beruntun nyatet. Keren!`);
  if (overBudget) lines.push("Ada budget yang jebol, cek yuk.");
  if (income > 0 && usedPct < 50) lines.push(`Baru kepakai ${usedPct}% dari pemasukan. Hemat!`);

  return (
    <section className="theme-card-shell shadow-lift relative rounded-[2rem] px-5 pb-5 pt-5 sm:px-7 sm:pt-6">
      <Mascot
        mood={mood}
        lines={lines}
        listen
        bubble="left"
        className="absolute -top-9 right-2 z-10 h-[5.75rem] w-[5.75rem] sm:-top-11 sm:right-4 sm:h-28 sm:w-28"
      />

      <div className="flex gap-0.5 pr-[5.5rem] sm:gap-1 sm:pr-28" role="tablist" aria-label="Periode">
        {(Object.keys(DATE_RANGE_LABELS) as DateRangeFilter[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={dateRange === key}
            onClick={() => onDateRangeChange(key)}
            className={cn(
              "tap-feedback whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors sm:px-3",
              dateRange === key ? "bg-hero-ink text-hero" : "text-hero-ink/70 hover:bg-hero-ink/10"
            )}
          >
            {DATE_RANGE_LABELS[key]}
          </button>
        ))}
      </div>

      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-hero-ink/65">Sisa saldo</p>
      <p
        key={balance}
        className="animate-number mt-1 font-display text-[2.6rem] font-semibold leading-none tracking-tight tabular-nums sm:text-[3.25rem]"
      >
        {balance < 0 && "−"}
        {formatIDR(Math.abs(balance))}
      </p>

      {/* Rasio pengeluaran vs pemasukan */}
      <div className="mt-5">
        <div className="flex justify-between text-[11px] font-semibold text-hero-ink/70">
          <span>{income > 0 ? `${usedPct}% pemasukan udah kepakai` : expense > 0 ? "Belum ada pemasukan" : "Belum ada transaksi"}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-hero-ink/15">
          <div
            className={cn("bar-grow h-full rounded-full", usedPct >= 90 ? "bg-accent-warm" : "bg-hero-ink")}
            style={{ width: `${usedPct}%` }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Stat icon={<ArrowDownLeft className="h-3.5 w-3.5" />} label="Masuk" value={income} />
        <Stat icon={<ArrowUpRight className="h-3.5 w-3.5" />} label="Keluar" value={expense} />
      </div>

      {(streakDays >= 2 || (members.length > 1 && expense > 0)) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hero-ink/10 pt-3">
          {streakDays >= 2 && (
            <span className="flex items-center gap-1 rounded-full bg-hero-ink/10 px-2.5 py-1 text-[11px] font-bold">
              <Flame className="h-3.5 w-3.5 text-accent-warm" />
              {streakDays} hari beruntun
            </span>
          )}
          {members.length > 1 && expense > 0 && (
            <button
              type="button"
              onClick={() => setShowBreakdown((v) => !v)}
              aria-expanded={showBreakdown}
              className="ml-auto flex items-center gap-1 text-[11px] font-bold text-hero-ink/75 hover:text-hero-ink"
            >
              Per orang
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showBreakdown && "rotate-180")} />
            </button>
          )}
        </div>
      )}

      {showBreakdown && (
        <div className="animate-enter mt-3 space-y-2">
          {expenseByUser.map((m) => (
            <div key={m.id}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-hero-ink/90">{m.id === currentUserId ? "Kamu" : m.name}</span>
                <span className="font-bold tabular-nums">{formatIDR(m.total)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-hero-ink/12">
                <div className="bar-grow h-full rounded-full bg-hero-ink/80" style={{ width: `${expense ? (m.total / expense) * 100 : 0}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-hero-ink/10 px-3.5 py-3">
      <p className="flex items-center gap-1 text-[11px] font-semibold text-hero-ink/70">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-hero-ink/15">{icon}</span>
        {label}
      </p>
      <p className="mt-1 truncate text-[15px] font-bold tabular-nums sm:text-base">{formatIDR(value)}</p>
    </div>
  );
}
