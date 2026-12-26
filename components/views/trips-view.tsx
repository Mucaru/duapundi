"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { Category, Transaction, Wallet } from "@/types";
import { useTrips, type TripData } from "@/hooks/use-trips";
import { countdownLabel, dateRangeLabel, durationLabel, tripMoney, tripPhase } from "@/lib/trip";
import { cn, formatIDRShort } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { Meter } from "@/components/trip/fields";
import { TripDetail } from "@/components/trip/trip-detail";
import { TripFormSheet } from "@/components/trip/trip-form-sheet";

interface TripsViewProps {
  householdId: string;
  userId: string;
  members: { id: string; name: string }[];
  categories: Category[];
  activeWallet: Wallet | null;
  openTripId: string | null;
  onOpenTrip: (id: string | null) => void;
  onSelectTransaction: (t: Transaction) => void;
}

export function TripsView(props: TripsViewProps) {
  const { householdId, openTripId, onOpenTrip } = props;
  const [form, setForm] = useState<"new" | "edit" | null>(null);
  const data = useTrips(householdId);

  if (!data) return <div className="h-40 animate-pulse rounded-[2rem] bg-surface-muted" aria-busy="true" />;

  const open = data.trips.find((t) => t.trip.id === openTripId);
  const active = data.trips.filter((t) => tripPhase(t.trip) !== "past");
  const past = data.trips.filter((t) => tripPhase(t.trip) === "past").reverse();

  return (
    <>
      {open ? (
        <TripDetail
          key={open.trip.id}
          data={open}
          txById={data.txById}
          categories={props.categories}
          activeWallet={props.activeWallet}
          userId={props.userId}
          members={props.members}
          onBack={() => onOpenTrip(null)}
          onEdit={() => setForm("edit")}
          onOpenTx={props.onSelectTransaction}
        />
      ) : data.trips.length === 0 ? (
        <section className="theme-surface flex flex-col items-center rounded-[1.75rem] border border-border bg-surface px-6 py-12 text-center">
          <Mascot home className="h-28 w-28" mood="starry" lines={["Ke pantai yuk, banyak ikan!", "Aku boleh ikut gak?"]} />
          <h2 className="mt-4 font-display text-xl font-semibold text-ink">Mau liburan ke mana?</h2>
          <p className="mt-1 max-w-xs text-sm text-ink-muted">Susun acara tiap hari, atur budget, dan cek barang bawaan bareng pasangan.</p>
          <Button size="lg" className="mt-5" onClick={() => setForm("new")}><Plus className="h-5 w-5" /> Rencanain liburan</Button>
        </section>
      ) : (
        <div className="space-y-6">
          <Button className="w-full sm:w-auto" onClick={() => setForm("new")}><Plus className="h-4 w-4" /> Liburan baru</Button>
          <TripGroup title="Yang ditunggu" trips={active} txById={data.txById} onOpen={onOpenTrip} />
          <TripGroup title="Udah lewat" trips={past} txById={data.txById} onOpen={onOpenTrip} />
        </div>
      )}

      {form && (
        <TripFormSheet
          trip={form === "edit" && open ? open.trip : null}
          householdId={householdId}
          userId={props.userId}
          defaultTravelers={props.members.length}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            setForm(null);
            onOpenTrip(id);
          }}
          onDeleted={() => {
            setForm(null);
            onOpenTrip(null);
          }}
        />
      )}
    </>
  );
}

function TripGroup({ title, trips, txById, onOpen }: { title: string; trips: TripData[]; txById: Map<string, Transaction>; onOpen: (id: string) => void }) {
  if (trips.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-bold text-ink-muted">{title}</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {trips.map(({ trip, items }) => {
          const money = tripMoney(items, txById);
          const ongoing = tripPhase(trip) === "ongoing";
          return (
            <button
              key={trip.id}
              type="button"
              onClick={() => onOpen(trip.id)}
              className="tap-feedback theme-surface rounded-[1.75rem] border border-border bg-surface p-5 text-left hover:border-primary/40"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block break-words font-display text-lg font-semibold leading-tight text-ink">{trip.name}</span>
                  <span className="mt-1 block text-xs text-ink-muted">{[trip.destination, durationLabel(trip)].filter(Boolean).join(" · ")}</span>
                  <span className="block text-xs text-ink-muted">{dateRangeLabel(trip)}</span>
                </span>
                <span className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs font-bold", ongoing ? "bg-primary text-primary-foreground" : "bg-surface-muted text-ink")}>
                  {countdownLabel(trip)}
                </span>
              </span>
              {trip.budget_amount > 0 && (
                <span className="mt-4 block">
                  <Meter value={money.actual} max={trip.budget_amount} over={money.actual > trip.budget_amount} />
                  <span className="mt-1.5 block text-xs font-semibold tabular-nums text-ink-muted">
                    {formatIDRShort(money.actual)} kepakai dari {formatIDRShort(trip.budget_amount)}
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
