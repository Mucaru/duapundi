import { BedDouble, Car, MapPin, Package, ShoppingBag, Utensils } from "lucide-react";
import type { Category, Transaction, Trip, TripCostType, TripItem } from "@/types";
import { formatIDR, localISODate, parseLocalDate, shiftDays } from "@/lib/utils";

export const COST_TYPES: { id: TripCostType; label: string; icon: typeof Car; match: RegExp }[] = [
  { id: "transport", label: "Transport", icon: Car, match: /transport|bensin|ojek/i },
  { id: "stay", label: "Nginap", icon: BedDouble, match: /nginap|hotel|akomodasi/i },
  { id: "food", label: "Makan", icon: Utensils, match: /makan|jajan|kuliner|food/i },
  { id: "activity", label: "Aktivitas", icon: MapPin, match: /wisata|hiburan/i },
  { id: "shopping", label: "Belanja", icon: ShoppingBag, match: /belanja|oleh/i },
  { id: "other", label: "Lainnya", icon: Package, match: /lain/i },
];

export const costType = (id: TripCostType) => COST_TYPES.find((c) => c.id === id) ?? COST_TYPES[5];

export const MAX_TRIP_DAYS = 60;

export function daysBetween(from: string, to: string): number {
  return Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / 86_400_000);
}

export const tripDays = (t: Pick<Trip, "start_date" | "end_date">) => daysBetween(t.start_date, t.end_date) + 1;
export const dayDate = (t: Trip, index: number) => shiftDays(t.start_date, index);

export type TripPhase = "upcoming" | "ongoing" | "past";

export function tripPhase(t: Trip, today = localISODate()): TripPhase {
  if (today < t.start_date) return "upcoming";
  return today > t.end_date ? "past" : "ongoing";
}

export function countdownLabel(t: Trip, today = localISODate()): string {
  const phase = tripPhase(t, today);
  if (phase === "past") return "Selesai";
  if (phase === "ongoing") return `Hari ke-${daysBetween(t.start_date, today) + 1}`;
  const left = daysBetween(today, t.start_date);
  return left === 1 ? "Besok!" : `${left} hari lagi`;
}

export function durationLabel(t: Pick<Trip, "start_date" | "end_date">): string {
  const d = tripDays(t);
  return d === 1 ? "1 hari" : `${d} hari ${d - 1} malam`;
}

export function dateRangeLabel(t: Pick<Trip, "start_date" | "end_date">): string {
  const f = (iso: string) =>
    parseLocalDate(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  return t.start_date === t.end_date ? f(t.start_date) : `${f(t.start_date)} – ${f(t.end_date)}`;
}

export function sortPlan(items: TripItem[]): TripItem[] {
  return [...items].sort(
    (a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.created_at.localeCompare(b.created_at)
  );
}

export interface TripMoney {
  planned: number;
  actual: number;
  /** Perkiraan total akhir: yang udah kejadian pakai angka asli, sisanya estimasi. */
  projected: number;
  byType: { id: TripCostType; planned: number; actual: number }[];
}

export function tripMoney(items: TripItem[], txById: Map<string, Transaction>): TripMoney {
  const byType = COST_TYPES.map((c) => ({ id: c.id, planned: 0, actual: 0 }));
  let projected = 0;
  for (const it of items) {
    if (it.kind !== "plan") continue;
    const row = byType.find((b) => b.id === it.cost_type) ?? byType[5];
    const actual = it.transaction_id ? txById.get(it.transaction_id)?.amount : undefined;
    row.planned += it.est_cost;
    row.actual += actual ?? 0;
    projected += actual ?? it.est_cost;
  }
  return {
    planned: byType.reduce((s, b) => s + b.planned, 0),
    actual: byType.reduce((s, b) => s + b.actual, 0),
    projected,
    byType: byType.filter((b) => b.planned > 0 || b.actual > 0),
  };
}

/** Tebakan kategori transaksi: khusus liburan dulu, baru sesuai jenis biaya. */
export function guessCategory(categories: Category[], type: TripCostType): string | null {
  const expense = categories.filter((c) => c.type === "expense");
  const hit =
    expense.find((c) => /liburan|jalan|travel|trip/i.test(c.name)) ??
    expense.find((c) => costType(type).match.test(c.name));
  return hit?.id ?? null;
}

export function tripShareText(trip: Trip, items: TripItem[]): string {
  const plan = items.filter((i) => i.kind === "plan");
  const line = (i: TripItem) =>
    `• ${i.time ? `${i.time} ` : ""}${i.title}${i.location ? ` (${i.location})` : ""}${i.est_cost ? ` ~${formatIDR(i.est_cost)}` : ""}`;
  const out = [trip.name, [trip.destination, dateRangeLabel(trip), durationLabel(trip)].filter(Boolean).join(" · ")];
  if (trip.budget_amount) out.push(`Budget ${formatIDR(trip.budget_amount)}`);
  const days = tripDays(trip);
  const general = plan.filter((i) => i.day_index === null || i.day_index >= days);
  if (general.length) out.push("", "Persiapan & umum", ...sortPlan(general).map(line));
  for (let d = 0; d < days; d++) {
    const list = sortPlan(plan.filter((i) => i.day_index === d));
    const date = parseLocalDate(dayDate(trip, d)).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" });
    out.push("", `Hari ${d + 1} · ${date}`, ...(list.length ? list.map(line) : ["• Bebas"]));
  }
  return out.join("\n");
}
