"use client";

import { Users } from "lucide-react";
import { MoneyInput } from "@/components/trip/fields";
import { halfOf, type SplitMember, type SplitValue } from "@/lib/split";
import { cn } from "@/lib/utils";

/** Muncul cuma kalau household-nya berdua. */
export function SplitPicker({ members, meId, amount, value, onChange }: { members: SplitMember[]; meId: string; amount: number; value: SplitValue | null; onChange: (v: SplitValue | null) => void }) {
  if (members.length !== 2) return null;
  const label = (m: SplitMember) => (m.id === meId ? "Kamu" : m.name);
  const other = value && members.find((m) => m.id !== value.payerId);

  return (
    <div className="rounded-2xl border border-border px-4 py-2.5">
      <button type="button" role="switch" aria-checked={value !== null} onClick={() => onChange(value ? null : { payerId: meId, share: null })} className="flex min-h-9 w-full items-center gap-2 text-left text-sm font-semibold text-ink">
        <Users className="h-4 w-4 text-ink-muted" />
        <span className="flex-1">Patungan</span>
        <span className={cn("flex h-6 w-11 rounded-full p-0.5 transition-colors", value ? "bg-primary" : "bg-border")}>
          <span className={cn("h-5 w-5 rounded-full bg-surface transition-transform", value && "translate-x-5")} />
        </span>
      </button>
      {value && other && (
        <div className="space-y-3 pb-1.5 pt-2.5">
          <div role="group" aria-label="Siapa yang bayar" className="flex items-center gap-1.5">
            <span className="mr-auto text-xs font-semibold text-ink-muted">Dibayar</span>
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={value.payerId === m.id}
                onClick={() => onChange({ payerId: m.id, share: null })}
                className={cn("tap-feedback max-w-32 truncate rounded-full px-3.5 py-2 text-xs font-bold", value.payerId === m.id ? "bg-ink text-background" : "bg-surface-muted text-ink-muted")}
              >
                {label(m)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_10rem] items-center gap-2">
            <label htmlFor="split-share" className="min-w-0 text-xs font-semibold text-ink-muted">
              Bagian {label(other)}
              <span className="block font-medium">{value.share === null ? "bagi rata" : "diatur sendiri"}</span>
            </label>
            <MoneyInput id="split-share" value={value.share ?? halfOf(amount)} onChange={(n) => onChange({ ...value, share: Math.min(n, amount) })} />
          </div>
        </div>
      )}
    </div>
  );
}
