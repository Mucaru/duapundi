"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { CloudOff, Repeat, Users } from "lucide-react";
import { db } from "@/lib/db/schema";
import { listRecentTransactions, listTransactions } from "@/lib/db/transactions";
import { isAutoTransaction } from "@/lib/recurring";
import { formatIDR, localISODate, parseLocalDate, shiftDays, cn } from "@/lib/utils";
import type { Category, Transaction, Wallet } from "@/types";
import { CategoryBadge } from "./form-parts";
import { Mascot } from "@/components/mascot/mascot";

const PAGE_SIZE = 30;

export function formatDateLabel(dateStr: string): string {
  const today = localISODate();
  if (dateStr === today) return "Hari ini";
  if (dateStr === shiftDays(today, -1)) return "Kemarin";
  return parseLocalDate(dateStr).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

interface RowProps {
  tx: Transaction;
  category: Category | undefined;
  memberLabel?: string | null;
  walletLabel?: string | null;
  pending?: boolean;
  onClick?: () => void;
}

export function TransactionRow({ tx, category, memberLabel, walletLabel, pending, onClick }: RowProps) {
  const isIncome = tx.type === "income";
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-surface-muted/70 active:bg-surface-muted"
    >
      <CategoryBadge category={category} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{category?.name ?? "Tanpa kategori"}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
          {tx.note ? <span className="truncate">{tx.note}</span> : null}
          {isAutoTransaction(tx.id) && <Repeat className="h-3 w-3 shrink-0" aria-label="Transaksi rutin" />}
          {tx.is_shared && <Users className="h-3 w-3 shrink-0" aria-label="Patungan" />}
          {memberLabel && (
            <span className="shrink-0 rounded-md bg-surface-muted px-1.5 py-px text-[10px] font-semibold">{memberLabel}</span>
          )}
          {walletLabel && (
            <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-px text-[10px] font-semibold text-primary">{walletLabel}</span>
          )}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className={cn("text-sm font-bold tabular-nums", isIncome ? "text-income" : "text-ink")}>
          {isIncome ? "+" : "−"}
          {formatIDR(tx.amount)}
        </p>
        {pending && (
          <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-semibold text-accent-warm">
            <CloudOff className="h-3 w-3" /> belum sync
          </p>
        )}
      </div>
    </button>
  );
}

interface TransactionListProps {
  householdId: string;
  categories: Category[];
  wallets: Wallet[];
  members: { id: string; name: string }[];
  currentUserId: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  categoryId?: string | null;
  userFilter?: string | null;
  walletId?: string | null;
  search?: string;
  limit?: number; // mode ringkas (beranda): tanpa pagination
  onSelectTransaction?: (transaction: Transaction) => void;
  emptyHint?: string;
}

export function TransactionList({
  householdId,
  categories,
  wallets,
  members,
  currentUserId,
  dateFrom,
  dateTo,
  categoryId,
  userFilter,
  walletId,
  search = "",
  limit,
  onSelectTransaction,
  emptyHint,
}: TransactionListProps) {
  const pendingIds = useLiveQuery(async () => {
    const items = await db.sync_queue.where("entity").equals("transaction").toArray();
    return new Set(items.map((i) => i.entity_id));
  }, []);

  const transactions = useLiveQuery(
    () =>
      limit && !dateFrom && !dateTo
        ? listRecentTransactions(householdId, limit, { categoryId, userId: userFilter, walletId })
        : listTransactions(householdId, {
        from: dateFrom,
        to: dateTo,
        categoryId,
        userId: userFilter,
        walletId,
      }),
    [householdId, dateFrom, dateTo, categoryId, userFilter, walletId, limit]
  );

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reset pagination tiap filter berubah — derived state saat render.
  const filterKey = `${householdId}|${dateFrom}|${dateTo}|${categoryId}|${userFilter}|${walletId}|${search}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(PAGE_SIZE);
  }

  function memberLabel(userId: string): string {
    if (userId === currentUserId) return "Kamu";
    return members.find((m) => m.id === userId)?.name ?? "?";
  }

  if (!transactions) {
    return (
      <div className="space-y-2" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 px-2.5 py-2.5">
            <div className="h-11 w-11 animate-pulse rounded-[0.9rem] bg-surface-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-1/3 animate-pulse rounded bg-surface-muted" />
              <div className="h-2.5 w-1/4 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filtered = q
    ? transactions.filter((t) => {
        const cat = categories.find((c) => c.id === t.category_id)?.name ?? "";
        return (
          cat.toLowerCase().includes(q) ||
          (t.note ?? "").toLowerCase().includes(q) ||
          String(t.amount).includes(q.replace(/\D/g, "") || "\u0000")
        );
      })
    : transactions;

  if (filtered.length === 0) {
    const isFiltered = Boolean(q || categoryId || userFilter);
    return (
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <Mascot home className="h-24 w-24" mood={isFiltered ? "calm" : "sleepy"} bubble="top" track={false} />
        <p className="mt-3 font-display text-lg font-semibold text-ink">
          {isFiltered ? "Gak ketemu" : "Masih kosong"}
        </p>
        <p className="mt-1 max-w-xs text-sm text-ink-muted">
          {emptyHint ??
            (isFiltered
              ? "Gak ada transaksi yang cocok. Coba longgarin filter atau kata kuncinya."
              : "Belum ada transaksi di periode ini. Tap tombol + buat mulai nyatet.")}
        </p>
      </div>
    );
  }

  const catById = new Map(categories.map((c) => [c.id, c]));
  const walletById = new Map(wallets.map((w) => [w.id, w]));
  const cap = limit ?? visibleCount;
  const visible = filtered.slice(0, cap);
  const hasMore = !limit && filtered.length > visibleCount;

  const groups = visible.reduce<Record<string, Transaction[]>>((acc, tx) => {
    (acc[tx.date] ??= []).push(tx);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      {Object.entries(groups).map(([date, txs]) => {
        const net = txs.reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
        return (
          <section key={date}>
            <div className="mb-1 flex items-baseline justify-between px-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">{formatDateLabel(date)}</p>
              <p className={cn("text-xs font-semibold tabular-nums", net >= 0 ? "text-income" : "text-ink-muted")}>
                {net >= 0 ? "+" : "−"}
                {formatIDR(Math.abs(net))}
              </p>
            </div>
            <div className="space-y-0.5">
              {txs.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  category={catById.get(tx.category_id)}
                  memberLabel={members.length > 1 ? memberLabel(tx.user_id) : null}
                  walletLabel={!walletId && wallets.length > 1 ? walletById.get(tx.wallet_id)?.name ?? "?" : null}
                  pending={pendingIds?.has(tx.id) ?? false}
                  onClick={() => onSelectTransaction?.(tx)}
                />
              ))}
            </div>
          </section>
        );
      })}

      {hasMore && (
        <button
          type="button"
          onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          className="tap-feedback w-full rounded-2xl border border-dashed border-border py-3 text-sm font-semibold text-ink-muted hover:text-ink"
        >
          Muat {Math.min(PAGE_SIZE, filtered.length - visibleCount)} transaksi lagi
        </button>
      )}
    </div>
  );
}
