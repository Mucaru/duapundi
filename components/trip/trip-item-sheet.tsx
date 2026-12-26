"use client";

import { useState } from "react";
import { Receipt, Trash2 } from "lucide-react";
import type { Transaction, Trip, TripCostType, TripItem } from "@/types";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { createTripItemsLocal, deleteTripItemLocal, updateTripItemLocal } from "@/lib/db/trips";
import { COST_TYPES, dayDate, tripDays } from "@/lib/trip";
import { cn, formatIDR, parseLocalDate } from "@/lib/utils";
import { Field, fieldClass, MoneyInput } from "./fields";

interface TripItemSheetProps {
  trip: Trip;
  item: TripItem | null; // null = tambah baru
  dayIndex: number | null;
  tx: Transaction | undefined;
  onClose: () => void;
  onSpend: (item: TripItem) => void;
  onOpenTx: (tx: Transaction) => void;
}

export function TripItemSheet({ trip, item, dayIndex, tx, onClose, onSpend, onOpenTx }: TripItemSheetProps) {
  const total = tripDays(trip);
  const initialDay = item ? item.day_index : dayIndex;
  const [title, setTitle] = useState(item?.title ?? "");
  const [day, setDay] = useState<number | null>(initialDay !== null && initialDay < total ? initialDay : null);
  const [time, setTime] = useState(item?.time ?? "");
  const [location, setLocation] = useState(item?.location ?? "");
  const [type, setType] = useState<TripCostType>(item?.cost_type ?? (dayIndex === null ? "transport" : "activity"));
  const [cost, setCost] = useState(item?.est_cost ?? 0);
  const [note, setNote] = useState(item?.note ?? "");
  const [saving, setSaving] = useState(false);

  const values = {
    title: title.trim(),
    day_index: day,
    time: time || null,
    location: location.trim() || null,
    note: note.trim() || null,
    cost_type: type,
    est_cost: cost,
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!values.title || saving) return;
    setSaving(true);
    if (item) await updateTripItemLocal(item.id, values);
    else
      await createTripItemsLocal([
        { ...values, household_id: trip.household_id, trip_id: trip.id, kind: "plan", is_done: false, transaction_id: null },
      ]);
    onClose();
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent>
        <SheetTitle className="font-display text-xl font-semibold text-ink">{item ? "Ubah rencana" : "Tambah rencana"}</SheetTitle>
        <form onSubmit={save} className="mt-5 space-y-4">
          <Field label="Mau ngapain" htmlFor="item-title">
            <input id="item-title" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={day === null ? "Misal: tiket kereta PP" : "Misal: sunrise di Borobudur"} className={fieldClass} />
          </Field>
          <div className="grid grid-cols-[1fr_8rem] gap-3">
            <Field label="Hari" htmlFor="item-day">
              <select id="item-day" value={day ?? ""} onChange={(e) => setDay(e.target.value === "" ? null : Number(e.target.value))} className={`${fieldClass} px-3 text-sm`}>
                <option value="">Persiapan & umum</option>
                {Array.from({ length: total }, (_, i) => (
                  <option key={i} value={i}>
                    Hari {i + 1} · {parseLocalDate(dayDate(trip, i)).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Jam" htmlFor="item-time">
              <input id="item-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${fieldClass} px-3 text-sm`} />
            </Field>
          </div>
          <Field label="Tempat" htmlFor="item-loc">
            <input id="item-loc" maxLength={120} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Opsional, nanti bisa dibuka di Maps" className={fieldClass} />
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold text-ink-muted">Jenis biaya</legend>
            <div className="grid grid-cols-3 gap-2">
              {COST_TYPES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={type === c.id}
                  onClick={() => setType(c.id)}
                  className={cn(
                    "tap-feedback flex h-11 items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold",
                    type === c.id ? "border-primary bg-primary/8 text-ink" : "border-transparent bg-surface-muted text-ink-muted"
                  )}
                >
                  <c.icon className="h-4 w-4" />
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Perkiraan biaya (total semua orang)" htmlFor="item-cost">
            <MoneyInput id="item-cost" value={cost} onChange={setCost} />
          </Field>
          <Field label="Catatan" htmlFor="item-note">
            <input id="item-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" className={fieldClass} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={!values.title || saving}>
            {values.title ? "Simpan" : "Isi dulu mau ngapain"}
          </Button>
        </form>
        {item && (
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            {tx ? (
              <Button variant="outline" onClick={() => onOpenTx(tx)}>
                <Receipt className="h-4 w-4" /> Dibayar {formatIDR(tx.amount)}
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={!values.title}
                onClick={async () => {
                  await updateTripItemLocal(item.id, values); // editan yang belum disimpan jangan hilang
                  onSpend({ ...item, ...values });
                }}
              >
                <Receipt className="h-4 w-4" /> Catat pengeluaran
              </Button>
            )}
            <Button
              variant="outline"
              size="icon"
              aria-label="Hapus rencana ini"
              className="text-danger"
              onClick={async () => {
                await deleteTripItemLocal(item.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
