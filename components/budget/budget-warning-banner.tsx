"use client";

import { AlertTriangle, ChevronRight } from "lucide-react";
import { formatIDR, cn } from "@/lib/utils";
import { useBudgetStatus } from "@/hooks/use-budget-alerts";

interface BudgetWarningBannerProps {
  householdId: string;
  onOpenBudget: () => void;
}

export function BudgetWarningBanner({ householdId, onOpenBudget }: BudgetWarningBannerProps) {
  const status = useBudgetStatus(householdId);
  const alerts = (status ?? []).filter((a) => a.pct >= 0.8);
  if (alerts.length === 0) return null;

  const worst = alerts[0];
  const isOver = worst.pct >= 1;

  return (
    <button
      type="button"
      onClick={onOpenBudget}
      className={cn(
        "tap-feedback animate-enter flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left",
        isOver ? "border-expense/30 bg-expense-soft" : "border-accent-warm/40 bg-accent-warm-soft"
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          isOver ? "bg-expense text-primary-foreground" : "bg-accent-warm text-primary-foreground"
        )}
      >
        <AlertTriangle className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink">
          {isOver ? `Budget ${worst.name} jebol` : `Budget ${worst.name} udah ${Math.round(worst.pct * 100)}%`}
        </span>
        <span className="block truncate text-xs text-ink-muted">
          {formatIDR(worst.spent)} dari {formatIDR(worst.limit)}
          {alerts.length > 1 && ` · +${alerts.length - 1} kategori lain`}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
    </button>
  );
}
