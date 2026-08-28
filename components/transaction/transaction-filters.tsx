"use client";

import type { Category } from "@/types";
import { cn } from "@/lib/utils";

export type DateRangeFilter = "this_month" | "last_month" | "all";

interface TransactionFiltersProps {
  categories: Category[];
  members: { id: string; name: string }[];
  currentUserId: string | null;
  dateRange: DateRangeFilter;
  onDateRangeChange: (value: DateRangeFilter) => void;
  categoryId: string | null;
  onCategoryChange: (value: string | null) => void;
  userFilter: string | null;
  onUserFilterChange: (value: string | null) => void;
}

export const DATE_RANGE_LABELS: Record<DateRangeFilter, string> = {
  this_month: "Bulan ini",
  last_month: "Bulan lalu",
  all: "Semua",
};

function FilterSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {label}
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">{children}</div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "tap-feedback shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium",
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-surface text-ink-muted"
      )}
    >
      {children}
    </button>
  );
}

export function TransactionFilters({
  categories,
  members,
  currentUserId,
  dateRange,
  onDateRangeChange,
  categoryId,
  onCategoryChange,
  userFilter,
  onUserFilterChange,
}: TransactionFiltersProps) {
  return (
    <div className="space-y-5">
      <FilterSection label="Periode">
        {(Object.keys(DATE_RANGE_LABELS) as DateRangeFilter[]).map((key) => (
          <Chip key={key} active={dateRange === key} onClick={() => onDateRangeChange(key)}>
            {DATE_RANGE_LABELS[key]}
          </Chip>
        ))}
      </FilterSection>

      {members.length > 1 && (
        <FilterSection label="Dicatat oleh">
          <Chip active={userFilter === null} onClick={() => onUserFilterChange(null)}>
            Semua orang
          </Chip>
          {members.map((m) => (
            <Chip
              key={m.id}
              active={userFilter === m.id}
              onClick={() => onUserFilterChange(m.id)}
            >
              {m.id === currentUserId ? "Kamu" : m.name}
            </Chip>
          ))}
        </FilterSection>
      )}

      <FilterSection label="Kategori">
        <Chip active={categoryId === null} onClick={() => onCategoryChange(null)}>
          Semua kategori
        </Chip>
        {categories.map((cat) => (
          <Chip
            key={cat.id}
            active={categoryId === cat.id}
            onClick={() => onCategoryChange(cat.id)}
          >
            {cat.name}
          </Chip>
        ))}
      </FilterSection>
    </div>
  );
}

export function dateRangeToBounds(range: DateRangeFilter): { from: string | null; to: string | null } {
  const now = new Date();
  if (range === "all") return { from: null, to: null };

  if (range === "this_month") {
    const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    return { from, to: null };
  }

  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const from = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, "0")}-01`;
  const lastDayOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  const to = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, "0")}-${String(lastDayOfLastMonth).padStart(2, "0")}`;
  return { from, to };
}
