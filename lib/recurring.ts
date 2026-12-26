import type { RecurringRule } from "@/types";
import { localISODate, parseLocalDate, shiftDays } from "@/lib/utils";

export const FREQUENCY_LABELS: Record<RecurringRule["frequency"], string> = {
  weekly: "Tiap minggu",
  monthly: "Tiap bulan",
  yearly: "Tiap tahun",
};

type Schedule = Pick<RecurringRule, "frequency" | "anchor_date" | "active_from">;

/**
 * Jadwal dari active_from s/d `until`. `key` = identitas periodenya:
 * sekali per bulan ("2026-12") walau tanggal patokannya diganti di tengah
 * bulan. Tanggal 31 di bulan pendek jatuh ke hari terakhir.
 */
export function occurrences(rule: Schedule, until: string): { date: string; key: string }[] {
  const from = rule.active_from > rule.anchor_date ? rule.active_from : rule.anchor_date;
  const out: { date: string; key: string }[] = [];
  if (from > until) return out;

  if (rule.frequency === "weekly") {
    const gap = Math.round((parseLocalDate(from).getTime() - parseLocalDate(rule.anchor_date).getTime()) / 86_400_000);
    for (let d = shiftDays(rule.anchor_date, Math.ceil(gap / 7) * 7); d <= until; d = shiftDays(d, 7)) out.push({ date: d, key: d });
    return out;
  }

  const anchor = parseLocalDate(rule.anchor_date);
  const start = parseLocalDate(from);
  const yearly = rule.frequency === "yearly";
  let y = start.getFullYear();
  let m = yearly ? anchor.getMonth() : start.getMonth();
  for (;;) {
    const lastDay = new Date(y, m + 1, 0).getDate();
    const date = localISODate(new Date(y, m, Math.min(anchor.getDate(), lastDay)));
    if (date > until) return out;
    if (date >= from) out.push({ date, key: date.slice(0, yearly ? 4 : 7) });
    if (yearly) y += 1;
    else if (++m > 11) {
      m = 0;
      y += 1;
    }
  }
}

export function nextOccurrence(rule: Schedule, today = localISODate()): string {
  const tomorrow = shiftDays(today, 1);
  const active_from = rule.active_from > tomorrow ? rule.active_from : tomorrow;
  const from = active_from > rule.anchor_date ? active_from : rule.anchor_date;
  return occurrences({ ...rule, active_from }, shiftDays(from, 370))[0].date;
}

/**
 * UUID v5 dari aturan + periode. Dua device yang bikin transaksi rutin
 * yang sama dapet ID yang sama → server cuma nyimpen satu.
 */
export async function occurrenceId(ruleId: string, key: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(`recurring:${ruleId}:${key}`))).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Dibikin otomatis (UUID v5), bukan dicatat tangan (v4). */
export const isAutoTransaction = (id: string) => id.charAt(14) === "5";
