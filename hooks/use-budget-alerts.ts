"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/schema";

export interface BudgetStatus {
  categoryId: string;
  name: string;
  color: string;
  spent: number;
  limit: number;
  pct: number;
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Status semua budget bulan ini (urut paling mepet dulu). Dipakai banner,
 *  halaman statistik, & mood maskot. 100% lokal (Dexie). */
export function useBudgetStatus(householdId: string): BudgetStatus[] | undefined {
  const month = currentMonth();
  const monthStart = `${month}-01`;

  return useLiveQuery(async () => {
    const [budgets, monthTx, categories] = await Promise.all([
      db.budgets
        .where("household_id")
        .equals(householdId)
        .filter((b) => b.deleted_at === null && b.month === month)
        .toArray(),
      db.transactions
        .where("date")
        .aboveOrEqual(monthStart)
        .filter((t) => t.household_id === householdId && t.deleted_at === null && t.type === "expense")
        .toArray(),
      db.categories.where("household_id").equals(householdId).toArray(),
    ]);
    return budgets
      .map((b) => {
        const spent = monthTx.filter((t) => t.category_id === b.category_id).reduce((s, t) => s + t.amount, 0);
        const cat = categories.find((c) => c.id === b.category_id);
        return {
          categoryId: b.category_id,
          name: cat?.name ?? "?",
          color: cat?.color ?? "#8a8f8c",
          spent,
          limit: b.limit_amount,
          pct: b.limit_amount > 0 ? spent / b.limit_amount : 0,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [householdId, month, monthStart]);
}
