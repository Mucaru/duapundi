import { db } from "./schema";
import { createRows, patchRow, removeRow, writeRows, type InputOf } from "./outbox";
import { occurrenceId, occurrences } from "@/lib/recurring";
import { localISODate } from "@/lib/utils";
import type { RecurringRule, Transaction } from "@/types";

export const createRecurringLocal = (input: InputOf<RecurringRule>) => createRows<RecurringRule>("recurring", [input]);
export const updateRecurringLocal = (id: string, patch: Partial<InputOf<RecurringRule>>) => patchRow<RecurringRule>("recurring", id, patch);
export const deleteRecurringLocal = (id: string) => removeRow("recurring", id);

/**
 * Bikin transaksi rutin yang udah jatuh tempo, termasuk yang kelewat
 * selama app gak dibuka. Idempotent: transaksi yang udah ada — termasuk
 * yang DIHAPUS user (tombstone) — gak dibikin ulang.
 */
export async function runRecurring(householdId: string): Promise<number> {
  const today = localISODate();
  const rules = await db.recurring_rules
    .where("household_id")
    .equals(householdId)
    .filter((r) => r.is_active && r.deleted_at === null)
    .toArray();
  if (rules.length === 0) return 0;

  const due: Transaction[] = [];
  for (const rule of rules) {
    for (const { date, key } of occurrences(rule, today)) {
      const now = new Date().toISOString();
      due.push({
        id: await occurrenceId(rule.id, key),
        household_id: householdId,
        wallet_id: rule.wallet_id,
        category_id: rule.category_id,
        user_id: rule.user_id,
        amount: rule.amount,
        type: rule.type,
        note: rule.note,
        date,
        is_shared: false,
        split_with: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        edited_by_user_id: rule.user_id,
      });
    }
  }

  return db.transaction("rw", db.transactions, db.sync_queue, async () => {
    const existing = await db.transactions.bulkGet(due.map((t) => t.id));
    const fresh = due.filter((_, i) => !existing[i]);
    await writeRows("transaction", "create", fresh);
    return fresh.length;
  });
}
