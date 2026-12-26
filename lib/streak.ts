import { isAutoTransaction } from "@/lib/recurring";
import { db } from "@/lib/db/schema";
import { localISODate, shiftDays } from "@/lib/utils";

/** Target streak — tiap nyampe salah satu ini, Cemong ngerayain. */
export const MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365];

export interface StreakInfo {
  /** Hari beruntun nyatet. Belum nyatet hari ini gak mutusin streak. */
  days: number;
  todayCount: number;
  /** 7 hari terakhir, urut lama → hari ini */
  week: { date: string; count: number }[];
  nextMilestone: number | null;
}

/** Streak SENGAJA lintas akun & filter — yang dirayain kebiasaannya,
 *  jadi transaksi rutin (otomatis) gak dihitung.
 *  100% lokal (Dexie), gak nyentuh network. */
export async function loadStreak(householdId: string, today = localISODate()): Promise<StreakInfo> {
  const since = shiftDays(today, -366);
  const counts = new Map<string, number>();
  await db.transactions
    .where("date")
    .between(since, today, true, true)
    .filter((t) => t.household_id === householdId && t.deleted_at === null && !isAutoTransaction(t.id))
    .each((t) => {
      counts.set(t.date, (counts.get(t.date) ?? 0) + 1);
    });

  let cursor = counts.has(today) ? today : shiftDays(today, -1);
  let days = 0;
  while (counts.has(cursor)) {
    days += 1;
    cursor = shiftDays(cursor, -1);
  }

  return {
    days,
    todayCount: counts.get(today) ?? 0,
    week: Array.from({ length: 7 }, (_, i) => {
      const date = shiftDays(today, i - 6);
      return { date, count: counts.get(date) ?? 0 };
    }),
    nextMilestone: MILESTONES.find((m) => m > days) ?? null,
  };
}

/** Kalimat perayaan sesudah nyimpen. `undefined` = pakai kalimat acak. */
export function streakCheerLine(info: StreakInfo, added: number): string | undefined {
  const firstToday = info.todayCount > 0 && info.todayCount <= added;
  if (!firstToday) return undefined;
  if (MILESTONES.includes(info.days)) return `${info.days} HARI BERUNTUN! Kamu keren banget!`;
  if (info.days >= 2) return `Hari ke-${info.days} beruntun. Lanjut besok ya!`;
  return "Ikan pertama hari ini. Nyam!";
}
