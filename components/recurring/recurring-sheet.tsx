"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Plus } from "lucide-react";
import { db } from "@/lib/db/schema";
import { createRecurringLocal, deleteRecurringLocal, runRecurring, updateRecurringLocal } from "@/lib/db/recurring";
import { FREQUENCY_LABELS, nextOccurrence } from "@/lib/recurring";
import type { Category, RecurringRule, Wallet } from "@/types";
import { cn, formatIDR, localISODate, parseLocalDate } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CategoryBadge, CategoryGrid, sortCategories, TypeToggle } from "@/components/transaction/form-parts";
import { Field, fieldClass, MoneyInput } from "@/components/trip/fields";

interface RecurringSheetProps {
  householdId: string;
  userId: string;
  categories: Category[];
  wallets: Wallet[];
  activeWallet: Wallet | null;
  onClose: () => void;
}

const PER_MONTH = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 };
const longDate = (iso: string) => parseLocalDate(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export function RecurringSheet(props: RecurringSheetProps) {
  const [editing, setEditing] = useState<RecurringRule | "new" | null>(null);
  const rules = useLiveQuery(
    () => db.recurring_rules.where("household_id").equals(props.householdId).filter((r) => r.deleted_at === null).toArray(),
    [props.householdId]
  );
  const sorted = [...(rules ?? [])].sort((a, b) => nextOccurrence(a).localeCompare(nextOccurrence(b)));
  const monthly = (type: RecurringRule["type"]) =>
    Math.round(sorted.filter((r) => r.is_active && r.type === type).reduce((s, r) => s + r.amount * PER_MONTH[r.frequency], 0));

  return (
    <Sheet open onOpenChange={(o) => !o && props.onClose()}>
      <SheetContent>
        {editing ? (
          <RuleForm {...props} rule={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        ) : (
          <>
            <SheetTitle className="font-display text-xl font-semibold text-ink">Transaksi rutin</SheetTitle>
            <p className="mt-1 text-sm text-ink-muted">Gaji, kos, langganan. Kecatat sendiri begitu app dibuka, yang kelewat ikut disusulin.</p>
            {sorted.length > 0 && (
              <p className="mt-4 rounded-2xl bg-surface-muted px-4 py-3 text-xs font-semibold text-ink-muted">
                Rata-rata per bulan: keluar <b className="tabular-nums text-ink">{formatIDR(monthly("expense"))}</b>, masuk <b className="tabular-nums text-ink">{formatIDR(monthly("income"))}</b>
              </p>
            )}
            <ul className="mt-2 divide-y divide-border">
              {sorted.map((r) => {
                const cat = props.categories.find((c) => c.id === r.category_id);
                return (
                  <li key={r.id}>
                    <button type="button" onClick={() => setEditing(r)} className={cn("flex w-full items-center gap-3 py-3 text-left", !r.is_active && "opacity-55")}>
                      <CategoryBadge category={cat} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{r.note || cat?.name || "Rutin"}</span>
                        <span className="block truncate text-xs text-ink-muted">
                          {r.is_active ? `${FREQUENCY_LABELS[r.frequency]} · berikutnya ${longDate(nextOccurrence(r))}` : "Lagi dijeda"}
                        </span>
                      </span>
                      <span className={cn("shrink-0 text-sm font-bold tabular-nums", r.type === "income" ? "text-income" : "text-ink")}>
                        {r.type === "income" ? "+" : "−"}{formatIDR(r.amount)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Button size="lg" className="mt-4 w-full" onClick={() => setEditing("new")}><Plus className="h-5 w-5" /> Tambah yang rutin</Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function RuleForm({ rule, onDone, householdId, userId, categories, wallets, activeWallet }: RecurringSheetProps & { rule: RecurringRule | null; onDone: () => void }) {
  const today = localISODate();
  const [type, setType] = useState(rule?.type ?? "expense");
  const [amount, setAmount] = useState(rule?.amount ?? 0);
  const [note, setNote] = useState(rule?.note ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(rule?.category_id ?? null);
  const [walletId, setWalletId] = useState(rule?.wallet_id ?? activeWallet?.id ?? "");
  const [frequency, setFrequency] = useState(rule?.frequency ?? "monthly");
  const [anchor, setAnchor] = useState(rule?.anchor_date ?? today);
  const [saving, setSaving] = useState(false);

  const hint = !amount ? "Isi nominal" : !categoryId ? "Pilih kategori dulu" : !walletId ? "Pilih akun" : null;
  const options = wallets.filter((w) => w.id === rule?.wallet_id || (w.deleted_at === null && !w.is_archived && (w.owner_user_id === null || w.owner_user_id === userId)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (hint || !categoryId || saving) return;
    setSaving(true);
    const values = { type, amount, note: note.trim() || null, category_id: categoryId, wallet_id: walletId, frequency, anchor_date: anchor };
    if (rule) {
      // Jadwal diganti → berlaku mulai hari ini, jangan bikin mundur ke belakang.
      const moved = frequency !== rule.frequency || anchor !== rule.anchor_date;
      await updateRecurringLocal(rule.id, { ...values, ...(moved ? { active_from: today } : {}) });
    } else {
      await createRecurringLocal({ ...values, household_id: householdId, user_id: userId, active_from: anchor, is_active: true });
    }
    await runRecurring(householdId); // yang jatuh tempo hari ini langsung kecatat
    onDone();
  }

  return (
    <form onSubmit={save}>
      <div className="flex items-center gap-1 pr-10">
        <button type="button" onClick={onDone} aria-label="Kembali" className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted"><ChevronLeft className="h-5 w-5" /></button>
        <SheetTitle className="font-display text-xl font-semibold text-ink">{rule ? "Ubah yang rutin" : "Tambah yang rutin"}</SheetTitle>
      </div>
      <div className="mt-4 space-y-4">
        <TypeToggle value={type} onChange={(t) => { setType(t); setCategoryId(null); }} />
        <Field label="Buat apa" htmlFor="rule-note">
          <input id="rule-note" maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Misal: bayar kos" className={fieldClass} />
        </Field>
        <Field label="Nominal" htmlFor="rule-amount"><MoneyInput id="rule-amount" value={amount} onChange={setAmount} /></Field>
        <CategoryGrid categories={sortCategories(categories, type)} value={categoryId} onChange={setCategoryId} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Seberapa sering" htmlFor="rule-freq">
            <select id="rule-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as RecurringRule["frequency"])} className={`${fieldClass} px-3 text-sm`}>
              {Object.entries(FREQUENCY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Mulai tanggal" htmlFor="rule-date">
            <input id="rule-date" type="date" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} className={`${fieldClass} px-3 text-sm`} />
          </Field>
        </div>
        <Field label="Akun" htmlFor="rule-wallet">
          <select id="rule-wallet" value={walletId} onChange={(e) => setWalletId(e.target.value)} className={`${fieldClass} px-3 text-sm`}>
            {options.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={Boolean(hint) || saving}>{hint ?? "Simpan"}</Button>
      </div>
      {rule && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={async () => {
            await updateRecurringLocal(rule.id, rule.is_active ? { is_active: false } : { is_active: true, active_from: today });
            if (!rule.is_active) await runRecurring(householdId);
            onDone();
          }}>{rule.is_active ? "Jeda dulu" : "Lanjutin"}</Button>
          <Button type="button" variant="outline" className="text-danger" onClick={async () => { await deleteRecurringLocal(rule.id); onDone(); }}>Hapus</Button>
          <p className="col-span-2 text-center text-xs text-ink-muted">Yang udah kecatat di Riwayat gak ikut berubah.</p>
        </div>
      )}
    </form>
  );
}
