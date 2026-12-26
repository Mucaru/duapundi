"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { Trip } from "@/types";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { createTripLocal, deleteTripLocal, updateTripLocal } from "@/lib/db/trips";
import { daysBetween, durationLabel, MAX_TRIP_DAYS } from "@/lib/trip";
import { localISODate, shiftDays } from "@/lib/utils";
import { Field, fieldClass, MoneyInput } from "./fields";

interface TripFormSheetProps {
  trip: Trip | null; // null = bikin baru
  householdId: string;
  userId: string;
  defaultTravelers: number;
  onClose: () => void;
  onSaved: (id: string) => void;
  onDeleted: () => void;
}

/** Di-mount cuma pas dibuka, jadi state form selalu mulai bersih. */
export function TripFormSheet({ trip, householdId, userId, defaultTravelers, onClose, onSaved, onDeleted }: TripFormSheetProps) {
  const [name, setName] = useState(trip?.name ?? "");
  const [destination, setDestination] = useState(trip?.destination ?? "");
  const [start, setStart] = useState(trip?.start_date ?? shiftDays(localISODate(), 14));
  const [end, setEnd] = useState(trip?.end_date ?? shiftDays(localISODate(), 16));
  const [budget, setBudget] = useState(trip?.budget_amount ?? 0);
  const [travelers, setTravelers] = useState(trip?.travelers ?? Math.max(1, defaultTravelers));
  const [note, setNote] = useState(trip?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const days = daysBetween(start, end) + 1;
  const error = days < 1 ? "Tanggal pulang harus sesudah berangkat." : days > MAX_TRIP_DAYS ? `Maksimal ${MAX_TRIP_DAYS} hari ya.` : null;
  const ready = name.trim() !== "" && !error && !saving;

  function changeStart(v: string) {
    if (!v) return;
    // Geser tanggal pulang juga, lamanya tetap
    if (days >= 1) setEnd(shiftDays(v, days - 1));
    setStart(v);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    const values = {
      name: name.trim(),
      destination: destination.trim(),
      start_date: start,
      end_date: end,
      budget_amount: budget,
      travelers,
      note: note.trim() || null,
    };
    if (trip) {
      await updateTripLocal(trip.id, values);
      onSaved(trip.id);
    } else {
      const row = await createTripLocal({ ...values, household_id: householdId, created_by: userId });
      onSaved(row.id);
    }
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        <SheetTitle className="font-display text-xl font-semibold text-ink">{trip ? "Ubah liburan" : "Rencana liburan baru"}</SheetTitle>
        <form onSubmit={save} className="mt-5 space-y-4">
          <Field label="Nama liburan" htmlFor="trip-name">
            <input id="trip-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Misal: Akhir tahun di Jogja" className={fieldClass} />
          </Field>
          <Field label="Mau ke mana" htmlFor="trip-dest">
            <input id="trip-dest" maxLength={80} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Kota atau tempat" className={fieldClass} />
          </Field>
          <div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Berangkat" htmlFor="trip-start">
                <input id="trip-start" type="date" value={start} onChange={(e) => changeStart(e.target.value)} className={`${fieldClass} px-3 text-sm`} />
              </Field>
              <Field label="Pulang" htmlFor="trip-end">
                <input id="trip-end" type="date" min={start} value={end} onChange={(e) => e.target.value && setEnd(e.target.value)} className={`${fieldClass} px-3 text-sm`} />
              </Field>
            </div>
            <p role={error ? "alert" : undefined} className={`mt-1.5 px-1 text-xs font-semibold ${error ? "text-danger" : "text-ink-muted"}`}>
              {error ?? durationLabel({ start_date: start, end_date: end })}
            </p>
          </div>
          <Field label="Total budget" htmlFor="trip-budget">
            <MoneyInput id="trip-budget" value={budget} onChange={setBudget} placeholder="Boleh diisi nanti" />
          </Field>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-ink">Berapa orang</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" aria-label="Kurangi orang" disabled={travelers <= 1} onClick={() => setTravelers((n) => n - 1)}>
                <Minus className="h-4 w-4" />
              </Button>
              <span aria-live="polite" className="w-8 text-center text-lg font-bold tabular-nums text-ink">{travelers}</span>
              <Button type="button" variant="outline" size="icon" aria-label="Tambah orang" disabled={travelers >= 99} onClick={() => setTravelers((n) => n + 1)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <Field label="Catatan" htmlFor="trip-note">
            <textarea id="trip-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Kode booking, alamat hotel, dll. (opsional)" className={`${fieldClass} h-auto py-3 text-sm`} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={!ready}>
            {name.trim() ? "Simpan" : "Isi nama dulu"}
          </Button>
          {trip && (
            <button type="button" onClick={() => setConfirmDelete(true)} className="w-full py-2 text-sm font-bold text-danger">
              Hapus liburan ini
            </button>
          )}
        </form>
        {trip && (
          <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title="Hapus liburan ini?"
            description="Rencana dan daftar bawaannya ikut hilang buat kamu dan pasangan. Pengeluaran yang udah dicatat tetap ada di Riwayat."
            destructive
            confirmLabel="Hapus"
            onConfirm={async () => {
              await deleteTripLocal(trip.id);
              onDeleted();
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
