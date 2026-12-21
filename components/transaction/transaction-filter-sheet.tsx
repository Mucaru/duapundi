"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  TransactionFilters,
  DATE_RANGE_LABELS,
  dateRangeToBounds,
  type DateRangeFilter,
} from "./transaction-filters";
import { listTransactions } from "@/lib/db/transactions";
import { exportTransactionsToXlsx } from "@/lib/export/xlsx";
import type { Category, Wallet } from "@/types";
import { localISODate } from "@/lib/utils";

interface TransactionFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  householdId: string;
  activeWallet: Wallet | null; // riwayat & export selalu scoped ke akun aktif
  categories: Category[];
  allWallets: Wallet[]; // lookup nama dompet (termasuk arsip) buat export
  members: { id: string; name: string }[];
  currentUserId: string | null;
  dateRange: DateRangeFilter;
  onDateRangeChange: (value: DateRangeFilter) => void;
  categoryId: string | null;
  onCategoryChange: (value: string | null) => void;
  userFilter: string | null;
  onUserFilterChange: (value: string | null) => void;
}

export function TransactionFilterSheet(props: TransactionFilterSheetProps) {
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    try {
      // Export ngikutin filter aktif DAN akun (dompet) yang lagi aktif —
      // query 100% dari Dexie lokal, nol hit ke Supabase.
      const bounds = dateRangeToBounds(props.dateRange);
      const transactions = await listTransactions(props.householdId, {
        from: bounds.from,
        to: bounds.to,
        categoryId: props.categoryId,
        userId: props.userFilter,
        walletId: props.activeWallet?.id ?? null,
      });

      const rangeLabel = DATE_RANGE_LABELS[props.dateRange].toLowerCase().replace(/\s+/g, "-");
      const today = localISODate();

      await exportTransactionsToXlsx(
        transactions,
        {
          categories: props.categories,
          wallets: props.allWallets,
          members: props.members,
          currentUserId: props.currentUserId,
          walletName: props.activeWallet?.name,
        },
        `money-tracker-${rangeLabel}-${today}.xlsx`
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent>
        <SheetTitle className="font-display text-xl font-semibold text-ink">
          Filter riwayat
        </SheetTitle>
        <div className="mt-5">
          <TransactionFilters
            categories={props.categories}
            members={props.members}
            currentUserId={props.currentUserId}
            dateRange={props.dateRange}
            onDateRangeChange={props.onDateRangeChange}
            categoryId={props.categoryId}
            onCategoryChange={props.onCategoryChange}
            userFilter={props.userFilter}
            onUserFilterChange={props.onUserFilterChange}
          />
        </div>
        <div className="mt-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={handleExport} disabled={exporting}>
            <Download className="h-4 w-4" />
            {exporting ? "Nyiapin..." : "Export Excel"}
          </Button>
          <Button className="flex-1" onClick={() => props.onOpenChange(false)}>
            Terapkan
          </Button>
        </div>
        <p className="mt-2 text-center text-xs text-ink-muted">
          Export ngikutin filter & akun yang lagi aktif
        </p>
      </SheetContent>
    </Sheet>
  );
}
