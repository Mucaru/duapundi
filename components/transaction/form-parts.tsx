"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Category, TransactionType } from "@/types";
import { cn, localISODate, shiftDays } from "@/lib/utils";

export function sortCategories(categories: Category[], type: TransactionType): Category[] {
  return categories
    .filter((c) => c.type === type)
    .sort((a, b) => (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0) || a.sort_order - b.sort_order);
}

export function CategoryBadge({
  category,
  size = "md",
}: {
  category: Pick<Category, "name" | "color"> | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const color = category?.color ?? "#8a8f8c";
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[0.9rem] font-display font-bold",
        size === "sm" && "h-8 w-8 text-sm",
        size === "md" && "h-11 w-11 text-base",
        size === "lg" && "h-12 w-12 text-lg"
      )}
      style={{
        backgroundColor: `color-mix(in oklab, ${color} 18%, transparent)`,
        color,
      }}
      aria-hidden="true"
    >
      {category?.name.charAt(0).toUpperCase() ?? "?"}
    </span>
  );
}

export function TypeToggle({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (t: TransactionType) => void;
}) {
  return (
    <div className="relative grid grid-cols-2 rounded-2xl bg-surface-muted p-1" role="tablist">
      <span
        aria-hidden="true"
        className={cn(
          "shadow-soft absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-surface transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          value === "income" && "translate-x-full"
        )}
      />
      {(["expense", "income"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={value === t}
          onClick={() => onChange(t)}
          className={cn(
            "relative z-10 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition-colors",
            value === t ? (t === "expense" ? "text-expense" : "text-income") : "text-ink-muted"
          )}
        >
          {t === "expense" ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
          {t === "expense" ? "Pengeluaran" : "Pemasukan"}
        </button>
      ))}
    </div>
  );
}

/** Grid kategori (wrap, bukan scroll samping — semua kelihatan sekali lirik). */
export function CategoryGrid({
  categories,
  value,
  onChange,
}: {
  categories: Category[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  if (categories.length === 0) {
    return (
      <p className="rounded-2xl bg-surface-muted px-4 py-3 text-center text-xs text-ink-muted">
        Belum ada kategori. Tambah dulu di Akun → Kelola kategori.
      </p>
    );
  }
  return (
    <div className="no-scrollbar grid max-h-[11.5rem] grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-5">
      {categories.map((cat) => {
        const active = value === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onChange(cat.id)}
            aria-pressed={active}
            className={cn(
              "tap-feedback flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 px-1 py-2 text-[11px] font-semibold",
              active ? "border-primary bg-primary/8 text-ink" : "border-transparent text-ink-muted hover:bg-surface-muted"
            )}
          >
            <CategoryBadge category={cat} size="sm" />
            <span className="w-full truncate text-center">{cat.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function DatePills({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const today = localISODate();
  const yesterday = shiftDays(today, -1);
  const isCustom = value !== today && value !== yesterday;
  return (
    <div className="flex items-center gap-1.5">
      {[
        { v: today, label: "Hari ini" },
        { v: yesterday, label: "Kemarin" },
      ].map((o) => (
        <button
          key={o.label}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn(
            "tap-feedback rounded-full px-3 py-1.5 text-xs font-semibold",
            value === o.v ? "bg-ink text-background" : "bg-surface-muted text-ink-muted"
          )}
        >
          {o.label}
        </button>
      ))}
      <label
        className={cn(
          "tap-feedback relative rounded-full px-3 py-1.5 text-xs font-semibold",
          isCustom ? "bg-ink text-background" : "bg-surface-muted text-ink-muted"
        )}
      >
        {isCustom
          ? new Date(value + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" })
          : "Tanggal lain"}
        <input
          type="date"
          value={value}
          max={today}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Pilih tanggal transaksi"
        />
      </label>
    </div>
  );
}
