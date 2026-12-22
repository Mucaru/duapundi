"use client";

import { useState } from "react";
import { ListPlus, Wallet as WalletIcon } from "lucide-react";
import type { Category, TransactionType, Wallet } from "@/types";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Numpad } from "./numpad";
import { CategoryGrid, DatePills, TypeToggle, sortCategories } from "./form-parts";
import { createTransactionLocal } from "@/lib/db/transactions";
import { localISODate } from "@/lib/utils";
import { loadStreak, streakCheerLine } from "@/lib/streak";
import { cheerMascot } from "@/components/mascot/mascot";

interface QuickAddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSwitchToBulk?: () => void;
  categories: Category[];
  activeWallet: Wallet | null; // akun aktif — transaksi baru SELALU masuk ke sini
  householdId: string;
  userId: string;
}

export function QuickAddSheet({
  open,
  onOpenChange,
  onSwitchToBulk,
  categories,
  activeWallet,
  householdId,
  userId,
}: QuickAddSheetProps) {
  const [type, setType] = useState<TransactionType>("expense");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => localISODate());
  const [saving, setSaving] = useState(false);

  const visibleCategories = sortCategories(categories, type);

  function reset() {
    setCategoryId(null);
    setAmount("");
    setNote("");
    setDate(localISODate());
  }

  async function handleSave() {
    if (!categoryId || !amount || !activeWallet || saving) return;
    setSaving(true);

    // Optimistic: tulis ke Dexie langsung. List baca via useLiveQuery.
    await createTransactionLocal({
      household_id: householdId,
      wallet_id: activeWallet.id,
      category_id: categoryId,
      user_id: userId,
      amount: parseInt(amount, 10),
      type,
      note: note.trim() || null,
      date,
    });

    setSaving(false);
    reset();
    onOpenChange(false);
    const line = streakCheerLine(await loadStreak(householdId), date === localISODate() ? 1 : 0);
    cheerMascot({ line: line ?? (type === "income" ? "Asik, ada pemasukan!" : undefined) });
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
        <div className="mb-4 flex items-center justify-between gap-3 pr-10">
          <SheetTitle className="font-display text-xl font-semibold text-ink">Catat transaksi</SheetTitle>
          {onSwitchToBulk && (
            <button
              type="button"
              onClick={onSwitchToBulk}
              className="tap-feedback flex shrink-0 items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1.5 text-[11px] font-bold text-ink-muted hover:text-ink"
            >
              <ListPlus className="h-3.5 w-3.5" />
              Banyak
            </button>
          )}
        </div>

        <TypeToggle
          value={type}
          onChange={(t) => {
            setType(t);
            setCategoryId(null);
          }}
        />

        <div className="mt-4">
          <CategoryGrid categories={visibleCategories} value={categoryId} onChange={setCategoryId} />
        </div>

        <div className="mt-4">
          <Numpad value={amount} onChange={setAmount} tone={type} />
        </div>

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan (opsional) — misal: makan siang bareng"
          className="mt-3 w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-muted/80"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <DatePills value={date} onChange={setDate} />
          {activeWallet && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
              <WalletIcon className="h-3.5 w-3.5" />
              {activeWallet.name}
            </span>
          )}
        </div>

        <Button
          size="lg"
          className="mt-4 w-full"
          disabled={!categoryId || !amount || saving || !activeWallet}
          onClick={handleSave}
        >
          {saving ? "Menyimpan..." : !categoryId ? "Pilih kategori dulu" : !amount ? "Isi nominal" : "Simpan"}
        </Button>
      </SheetContent>
    </Sheet>
  );
}
