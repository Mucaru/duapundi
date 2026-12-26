"use client";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const fieldClass =
  "h-12 w-full min-w-0 rounded-2xl border border-border bg-surface px-4 text-base text-ink placeholder:text-ink-muted/80";

export function Field({ label, htmlFor, children, className }: { label: string; htmlFor: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs font-semibold">{label}</Label>
      {children}
    </div>
  );
}

/** Input rupiah: yang disimpan angka mentah, yang kelihatan pakai titik ribuan. */
export function MoneyInput({ id, value, onChange, placeholder = "0" }: { id: string; value: number; onChange: (n: number) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-muted">Rp</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        value={value ? value.toLocaleString("id-ID") : ""}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 10)))}
        className={cn(fieldClass, "pl-11 font-semibold tabular-nums")}
      />
    </div>
  );
}

export function Meter({ value, max, over }: { value: number; max: number; over?: boolean }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
      <div
        className={cn("bar-grow h-full rounded-full", over ? "bg-expense" : "bg-primary")}
        style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }}
      />
    </div>
  );
}
