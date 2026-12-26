"use client";

import { useState } from "react";
import { Wallet as WalletIcon } from "lucide-react";
import type { Category, Trip, TripItem, Wallet } from "@/types";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CategoryGrid, DatePills, sortCategories } from "@/components/transaction/form-parts";
import { cheerMascot } from "@/components/mascot/mascot";
import { createTransactionLocal } from "@/lib/db/transactions";
import { createTripItemsLocal, updateTripItemLocal } from "@/lib/db/trips";
import { daysBetween, guessCategory, tripPhase } from "@/lib/trip";
import { localISODate } from "@/lib/utils";
import { SplitPicker } from "@/components/transaction/split-picker";
import { splitFields, type SplitMember, type SplitValue } from "@/lib/split";
import { Field, fieldClass, MoneyInput } from "./fields";

interface TripSpendSheetProps {
  trip: Trip;
  item: TripItem | null; // null = pengeluaran dadakan, di luar rencana
  categories: Category[];
  activeWallet: Wallet | null;
  userId: string;
  members: SplitMember[];
  onClose: () => void;
}

/** Bikin transaksi beneran di akun aktif, lalu ditautin ke rencana liburan. */
export function TripSpendSheet({ trip, item, categories, activeWallet, userId, members, onClose }: TripSpendSheetProps) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [amount, setAmount] = useState(item?.est_cost ?? 0);
  const [categoryId, setCategoryId] = useState(() => guessCategory(categories, item?.cost_type ?? "other"));
  const [date, setDate] = useState(() => localISODate());
  const [split, setSplit] = useState<SplitValue | null>(null);
  const [saving, setSaving] = useState(false);

  const hint = !activeWallet
    ? "Belum ada akun aktif"
    : !title.trim()
      ? "Isi buat apa"
      : !amount
        ? "Isi nominal"
        : !categoryId
          ? "Pilih kategori dulu"
          : null;

  async function save() {
    if (hint || saving || !activeWallet || !categoryId) return;
    setSaving(true);
    const tx = await createTransactionLocal({
      household_id: trip.household_id,
      wallet_id: activeWallet.id,
      category_id: categoryId,
      ...splitFields(split, amount, members, userId),
      recorded_by: userId,
      amount,
      type: "expense",
      note: `${title.trim()} · ${trip.name}`,
      date,
    });
    if (item) await updateTripItemLocal(item.id, { transaction_id: tx.id, is_done: true });
    else
      await createTripItemsLocal([
        {
          household_id: trip.household_id,
          trip_id: trip.id,
          kind: "plan",
          title: title.trim(),
          day_index: tripPhase(trip, date) === "ongoing" ? daysBetween(trip.start_date, date) : null,
          time: null,
          location: null,
          note: null,
          cost_type: "other",
          est_cost: 0,
          is_done: true,
          transaction_id: tx.id,
        },
      ]);
    onClose();
    cheerMascot({ line: "Kecatet! Lanjut liburannya!" });
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        <SheetTitle className="pr-10 font-display text-xl font-semibold text-ink">{item ? "Catat pengeluaran" : "Pengeluaran dadakan"}</SheetTitle>
        <div className="mt-5 space-y-4">
          <Field label="Buat apa" htmlFor="spend-title">
            <input id="spend-title" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Misal: parkir, es dawet" className={fieldClass} />
          </Field>
          <Field label="Nominal sebenarnya" htmlFor="spend-amount">
            <MoneyInput id="spend-amount" value={amount} onChange={setAmount} />
          </Field>
          <CategoryGrid categories={sortCategories(categories, "expense")} value={categoryId} onChange={setCategoryId} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DatePills value={date} onChange={setDate} />
            {activeWallet && (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
                <WalletIcon className="h-3.5 w-3.5" />
                {activeWallet.name}
              </span>
            )}
          </div>
          <SplitPicker members={members} meId={userId} amount={amount} value={split} onChange={setSplit} />
          <Button size="lg" className="w-full" disabled={Boolean(hint) || saving} onClick={save}>
            {hint ?? "Simpan ke Riwayat"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
