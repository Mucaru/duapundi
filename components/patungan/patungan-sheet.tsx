"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/schema";
import { createRows, removeRow } from "@/lib/db/outbox";
import type { Settlement, Transaction } from "@/types";
import { netDebt, type SplitMember } from "@/lib/split";
import { formatIDR, localISODate, parseLocalDate } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cheerMascot } from "@/components/mascot/mascot";

const day = (iso: string) => parseLocalDate(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

export function PatunganSheet({ householdId, meId, members, onClose, onOpenTx }: { householdId: string; meId: string; members: SplitMember[]; onClose: () => void; onOpenTx: (t: Transaction) => void }) {
  const other = members.find((m) => m.id !== meId);
  const [saving, setSaving] = useState(false);
  const data = useLiveQuery(async () => {
    const [txs, settlements] = await Promise.all([
      db.transactions.where("household_id").equals(householdId).filter((t) => t.is_shared && t.deleted_at === null).toArray(),
      db.settlements.where("household_id").equals(householdId).filter((s) => s.deleted_at === null).toArray(),
    ]);
    return { txs, settlements };
  }, [householdId]);

  const net = data && other ? netDebt(data.txs, data.settlements, meId, other.id) : 0;
  const rows = data
    ? [
        ...data.txs.map((t) => ({ key: t.id, at: t.date + t.created_at, tx: t, settlement: null })),
        ...data.settlements.map((s) => ({ key: s.id, at: s.date + s.created_at, tx: null, settlement: s })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40)
    : [];
  const name = (id: string) => (id === meId ? "Kamu" : (members.find((m) => m.id === id)?.name ?? "?"));

  async function settle() {
    if (!other || net === 0 || saving) return;
    setSaving(true);
    await createRows<Settlement>("settlement", [
      {
        household_id: householdId,
        from_user_id: net > 0 ? other.id : meId,
        to_user_id: net > 0 ? meId : other.id,
        amount: Math.abs(net),
        date: localISODate(),
      },
    ]);
    setSaving(false);
    cheerMascot({ mood: "love", line: "Lunas! Akur terus ya kalian." });
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        <SheetTitle className="font-display text-xl font-semibold text-ink">Patungan</SheetTitle>
        {!other ? (
          <p className="mt-4 text-sm text-ink-muted">Patungan butuh dua orang. Undang pasanganmu dulu lewat menu Household.</p>
        ) : !data ? null : (
          <>
            <div className="theme-card-shell mt-4 rounded-2xl px-5 py-4">
              <p className="text-sm text-hero-ink/75">{net === 0 ? "Impas, gak ada utang" : net > 0 ? `${other.name} utang ke kamu` : `Kamu utang ke ${other.name}`}</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{formatIDR(Math.abs(net))}</p>
            </div>
            {net !== 0 && (
              <>
                <Button size="lg" className="mt-3 w-full" disabled={saving} onClick={settle}>Tandai lunas</Button>
                <p className="mt-2 text-center text-xs text-ink-muted">Cuma nandain. Transfernya tetap kalian lakuin sendiri.</p>
              </>
            )}
            {data && rows.length === 0 && (
              <p className="mt-5 text-sm text-ink-muted">Belum ada. Nyalain “Patungan” pas nyatet pengeluaran, hitungannya otomatis masuk ke sini.</p>
            )}
            <ul className="mt-4 divide-y divide-border">
              {rows.map(({ key, tx, settlement }) =>
                tx ? (
                  <li key={key}>
                    <button type="button" onClick={() => onOpenTx(tx)} className="flex w-full items-center justify-between gap-3 py-3 text-left">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">{tx.note ?? "Tanpa catatan"}</span>
                        <span className="block text-xs text-ink-muted">{day(tx.date)} · {name(tx.user_id)} bayar {formatIDR(tx.amount)}</span>
                      </span>
                      <span className="shrink-0 text-right text-xs text-ink-muted">
                        Bagian {name(tx.split_with?.[0]?.user_id ?? "")}
                        <span className="block text-sm font-bold tabular-nums text-ink">{formatIDR(tx.split_with?.[0]?.amount ?? 0)}</span>
                      </span>
                    </button>
                  </li>
                ) : settlement ? (
                  <li key={key} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-income">Lunas {formatIDR(settlement.amount)}</span>
                      <span className="block text-xs text-ink-muted">{day(settlement.date)} · {name(settlement.from_user_id)} ke {name(settlement.to_user_id)}</span>
                    </span>
                    <button type="button" onClick={() => removeRow("settlement", settlement.id)} className="h-11 shrink-0 px-2 text-xs font-bold text-danger">Batalin</button>
                  </li>
                ) : null
              )}
            </ul>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
