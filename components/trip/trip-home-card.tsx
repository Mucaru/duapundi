"use client";

import { ChevronRight, Palmtree } from "lucide-react";
import { useTrips } from "@/hooks/use-trips";
import { countdownLabel, dateRangeLabel, daysBetween, sortPlan, tripPhase } from "@/lib/trip";
import { localISODate } from "@/lib/utils";

/** Liburan yang lagi jalan / paling dekat. Gak ada → gak makan tempat. */
export function TripHomeCard({ householdId, onOpen }: { householdId: string; onOpen: (tripId: string) => void }) {
  const data = useTrips(householdId);
  const today = localISODate();
  const next = data?.trips.find((t) => tripPhase(t.trip, today) !== "past");
  if (!next) return null;

  const { trip, items } = next;
  const ongoing = tripPhase(trip, today) === "ongoing";
  const todo = ongoing
    ? sortPlan(items.filter((i) => i.kind === "plan" && i.day_index === daysBetween(trip.start_date, today) && !i.is_done))[0]
    : undefined;

  return (
    <button
      type="button"
      onClick={() => onOpen(trip.id)}
      className="tap-feedback theme-surface flex w-full items-center gap-3 rounded-[1.75rem] border border-border bg-surface p-4 text-left"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-warm-soft text-accent-warm">
        <Palmtree className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-ink">{trip.name}</span>
        <span className="block truncate text-xs text-ink-muted">
          {todo ? `Berikutnya: ${todo.time ? `${todo.time} ` : ""}${todo.title}` : trip.destination || dateRangeLabel(trip)}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-bold text-ink">{countdownLabel(trip, today)}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
    </button>
  );
}
