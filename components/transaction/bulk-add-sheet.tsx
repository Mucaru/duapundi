"use client";

import { useState } from "react";
import { X, Check } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Numpad } from "./numpad";
import { CategoryGrid, DatePills, TypeToggle, sortCategories } from "./form-parts";
import { createTransactionLocal } from "@/lib/db/transactions";
import type { Category, TransactionType, Wallet } from "@/types";
import { cn, formatIDR, localISODate } from "@/lib/utils";
import { loadStreak, streakCheerLine } from "@/lib/streak";
import { cheerMascot } from "@/components/mascot/mascot";

interface QueuedItem {
  key: string;
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  amount: number;
}

interface BulkAddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  activeWallet: Wallet | null;
  householdId: string;
  userId: string;
}

/**
 * Pola SAMA PERSIS kayak quick-add (kategori → numpad → tambah), cuma
 * diulang beberapa kali sebelum semuanya disimpan bareng di akhir.
 */
export function BulkAddSheet({
  open,
  onOpenChange,
  categories,
  activeWallet,
  householdId,
  userId,
}: BulkAddSheetProps) {
  const [type, setType] = useState<TransactionType>("expense");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => localISODate());
  const [queue, setQueue] = useState<QueuedItem[]>([]);
  const [saving, setSaving] = useState(false);

  const visibleCategories = sortCategories(categories, type);
  const total = queue.reduce((sum, q) => sum + (q.type === "income" ? q.amount : -q.amount), 0);

  function reset() {
    setQueue([]);
    setAmount("");
    setCategoryId(null);
    setType("expense");
    setDate(localISODate());
  }

  function handleAddToQueue() {
    const numericAmount = parseInt(amount || "0", 10);
    if (!categoryId || numericAmount <= 0) return;
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;

    setQueue((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        type,
        categoryId,
        categoryName: cat.name,
        categoryColor: cat.color,
        amount: numericAmount,
      },
    ]);
    // Tipe tetap — biasanya orang catat beberapa item bertipe sama berturut-turut.
    setAmount("");
    setCategoryId(null);
  }

  async function handleSaveAll() {
    if (queue.length === 0 || !activeWallet || saving) return;
    setSaving(true);
    for (const item of queue) {
      await createTransactionLocal({
        household_id: householdId,
        wallet_id: activeWallet.id,
        category_id: item.categoryId,
        user_id: userId,
        amount: item.amount,
        type: item.type,
        note: null,
        date,
      });
    }
    const n = queue.length;
    setSaving(false);
    reset();
    onOpenChange(false);
    const line = streakCheerLine(await loadStreak(householdId), date === localISODate() ? n : 0);
    cheerMascot({ line: line ?? `${n} kuaci sekaligus! Pipiku penuh!` });
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <SheetContent>
        <SheetTitle className="pr-10 font-display text-xl font-semibold text-ink">Catat banyak sekaligus</SheetTitle>
        <p className="mt-1 text-sm text-ink-muted">Tambah satu-satu ke antrian, simpan semuanya di akhir.</p>

        {queue.length > 0 && (
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
            {queue.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setQueue((prev) => prev.filter((q) => q.key !== item.key))}
                className="animate-enter group flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-muted py-1.5 pl-3 pr-2 text-xs font-semibold text-ink"
                aria-label={`Hapus ${item.categoryName} dari antrian`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.categoryColor }} />
                {item.categoryName} · {item.type === "income" ? "+" : "-"}
                {formatIDR(item.amount)}
                <X className="h-3 w-3 text-ink-muted group-hover:text-danger" />
              </button>
            ))}
          </div>
        )}

        <div className="mt-4">
          <TypeToggle
            value={type}
            onChange={(t) => {
              setType(t);
              setCategoryId(null);
            }}
          />
        </div>

        <div className="mt-4">
          <CategoryGrid categories={visibleCategories} value={categoryId} onChange={setCategoryId} />
        </div>

        <div className="mt-4">
          <Numpad value={amount} onChange={setAmount} tone={type} />
        </div>

        <div className="mt-3">
          <DatePills value={date} onChange={setDate} />
        </div>

        <Button
          size="lg"
          variant="outline"
          className="mt-4 w-full"
          disabled={!categoryId || parseInt(amount || "0", 10) <= 0}
          onClick={handleAddToQueue}
        >
          <Check className="h-4 w-4" />
          Tambah ke antrian
        </Button>

        {queue.length > 0 && (
          <>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface-muted px-4 py-3">
              <span className="text-sm text-ink-muted">{queue.length} transaksi diantre</span>
              <span className={cn("text-sm font-bold tabular-nums", total >= 0 ? "text-income" : "text-expense")}>
                {total >= 0 ? "+" : "-"}
                {formatIDR(Math.abs(total))}
              </span>
            </div>
            <Button size="lg" className="mt-3 w-full" disabled={saving || !activeWallet} onClick={handleSaveAll}>
              {saving ? "Menyimpan..." : `Simpan ${queue.length} transaksi`}
            </Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
