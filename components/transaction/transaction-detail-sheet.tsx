"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { Category, Transaction } from "@/types";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Numpad } from "./numpad";
import { updateTransactionLocal, deleteTransactionLocal } from "@/lib/db/transactions";
import { parseLocalDate } from "@/lib/utils";
import { splitFields, splitValueOf, type SplitMember } from "@/lib/split";
import { SplitPicker } from "./split-picker";
import { CategoryGrid, sortCategories } from "./form-parts";

interface TransactionDetailSheetProps {
  transaction: Transaction | null;
  categories: Category[];
  userId: string;
  members: SplitMember[];
  onClose: () => void;
}

/**
 * Form terpisah, di-key oleh transaction.id di parent — jadi tiap kali
 * transaksi yang dipilih beda, komponen ini remount total dengan state
 * awal yang benar (bukan lewat useEffect+setState yang bikin cascading
 * render dan gak disarankan React terbaru).
 */
function TransactionEditForm({
  transaction,
  categories,
  userId,
  members,
  onClose,
}: {
  transaction: Transaction;
  categories: Category[];
  userId: string;
  members: SplitMember[];
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(String(transaction.amount));
  const [categoryId, setCategoryId] = useState<string | null>(transaction.category_id);
  const [note, setNote] = useState(transaction.note ?? "");
  const [split, setSplit] = useState(() => splitValueOf(transaction));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const visibleCategories = sortCategories(categories, transaction.type);

  const numeric = parseInt(amount || "0", 10);
  const shared = splitFields(split, numeric, members, transaction.user_id);
  const hasChanges =
    shared.user_id !== transaction.user_id ||
    shared.is_shared !== transaction.is_shared ||
    shared.split_with?.[0]?.amount !== transaction.split_with?.[0]?.amount ||
    numeric !== transaction.amount ||
    categoryId !== transaction.category_id ||
    note !== (transaction.note ?? "");

  async function handleSave() {
    if (!categoryId || !amount || saving) return;
    setSaving(true);
    await updateTransactionLocal(
      transaction.id,
      { amount: numeric, category_id: categoryId, note: note || null, ...(members.length === 2 ? shared : {}) },
      userId
    );
    setSaving(false);
    onClose();
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    await deleteTransactionLocal(transaction.id, userId);
    setDeleting(false);
    setConfirmDelete(false);
    onClose();
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <SheetTitle className="font-display text-xl font-semibold text-ink">
          Edit transaksi
        </SheetTitle>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="tap-feedback mr-10 flex items-center gap-1.5 rounded-full bg-expense-soft px-3 py-1.5 text-xs font-bold text-danger"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Hapus
        </button>
      </div>

      <p className="mt-1 text-sm text-ink-muted">
        {transaction.type === "income" ? "Pemasukan" : "Pengeluaran"} ·{" "}
        {parseLocalDate(transaction.date).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </p>

      <div className="mt-4">
        <CategoryGrid categories={visibleCategories} value={categoryId} onChange={setCategoryId} />
      </div>

      <div className="mt-4">
        <Numpad value={amount} onChange={setAmount} tone={transaction.type} />
      </div>

      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Catatan (opsional)"
        className="mt-3 w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-muted/80"
      />

      {transaction.type === "expense" && (
        <div className="mt-3">
          <SplitPicker members={members} meId={userId} amount={numeric} value={split} onChange={setSplit} />
        </div>
      )}

      <Button
        size="lg"
        className="mt-5 w-full"
        disabled={!categoryId || !amount || saving || !hasChanges}
        onClick={handleSave}
      >
        {saving ? "Menyimpan..." : hasChanges ? "Simpan perubahan" : "Gak ada perubahan"}
      </Button>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Hapus transaksi ini?"
        description="Transaksi akan dihapus dari riwayat kamu dan pasangan. Aksi ini gak bisa dibatalin dari UI."
        destructive
        confirmLabel="Hapus"
        isPending={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}

export function TransactionDetailSheet({
  transaction,
  categories,
  userId,
  members,
  onClose,
}: TransactionDetailSheetProps) {
  return (
    <Sheet open={transaction !== null} onOpenChange={(next) => !next && onClose()}>
      <SheetContent>
        {transaction && (
          <TransactionEditForm
            key={transaction.id}
            transaction={transaction}
            categories={categories}
            userId={userId}
            members={members}
            onClose={onClose}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
