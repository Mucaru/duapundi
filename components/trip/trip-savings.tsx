"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Trip, TripSaving } from "@/types";
import { addTripSavingLocal, deleteTripSavingLocal } from "@/lib/db/trips";
import type { SplitMember } from "@/lib/split";
import { formatIDR, localISODate, parseLocalDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { cheerMascot } from "@/components/mascot/mascot";
import { Panel } from "@/components/views/home-view";
import { Meter, MoneyInput } from "./fields";

export function TripSavings({ trip, savings, target, members, userId }: { trip: Trip; savings: TripSaving[]; target: number; members: SplitMember[]; userId: string }) {
  const [amount, setAmount] = useState(0);
  const total = savings.reduce((s, x) => s + x.amount, 0);
  const rows = [...savings].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const name = (id: string) => (id === userId ? "Kamu" : (members.find((m) => m.id === id)?.name ?? "?"));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!amount) return;
    setAmount(0);
    await addTripSavingLocal({ household_id: trip.household_id, trip_id: trip.id, user_id: userId, amount, date: localISODate() });
    const done = target > 0 && total < target && total + amount >= target;
    cheerMascot({ mood: "starry", line: done ? "Target tercapai! Siap berangkat!" : "Makin deket ke liburan!" });
  }

  return (
    <Panel title="Tabungan">
      <div className="px-1">
        <p className="text-sm text-ink-muted">
          <span className="font-display text-2xl font-semibold tabular-nums text-ink">{formatIDR(total)}</span>
          {target > 0 && <> dari {formatIDR(target)}</>}
        </p>
        {target > 0 && <div className="mt-2"><Meter value={total} max={target} /></div>}
      </div>
      <form onSubmit={add} className="mt-4 flex gap-2">
        <label htmlFor="saving-amount" className="sr-only">Nominal yang disisihin</label>
        <div className="flex-1"><MoneyInput id="saving-amount" value={amount} onChange={setAmount} /></div>
        <Button type="submit" className="h-12" disabled={!amount}><Plus className="h-4 w-4" /> Sisihin</Button>
      </form>
      <p className="mt-2 px-1 text-[11px] text-ink-muted">Cuma nandain uang yang disisihin, saldo gak berkurang.</p>
      {rows.length > 0 && (
        <ul className="mt-2 divide-y divide-border">
          {rows.map((s) => (
            <li key={s.id} className="flex items-center gap-2 pl-1 text-sm">
              <span className="min-w-0 flex-1 truncate text-ink-muted">{name(s.user_id)} · {parseLocalDate(s.date).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span>
              <span className="font-bold tabular-nums text-ink">{formatIDR(s.amount)}</span>
              <button type="button" aria-label={`Hapus tabungan ${formatIDR(s.amount)}`} onClick={() => deleteTripSavingLocal(s.id)} className="flex h-11 w-10 items-center justify-center text-ink-muted hover:text-danger"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
