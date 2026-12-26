"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useHousehold } from "@/hooks/use-household";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useActiveWallet } from "@/hooks/use-active-wallet";
import { usePinLock } from "@/hooks/use-pin-lock";
import type { Transaction } from "@/types";
import type { DateRangeFilter } from "@/components/transaction/transaction-filters";
import { QuickAddSheet } from "@/components/transaction/quick-add-sheet";
import { WalletSwitcher } from "@/components/wallet/wallet-switcher";
import { SyncStatusBadge } from "@/components/layout/sync-status-badge";
import { SyncProvider } from "@/components/providers/sync-provider";
import { PinLockScreen } from "@/components/pin/pin-lock-screen";
import { BottomNav, SideNav, type AppTab } from "@/components/layout/app-nav";
import { HomeView } from "@/components/views/home-view";
import { Mascot } from "@/components/mascot/mascot";
import { MascotPeek } from "@/components/mascot/mascot-peek";
import { greetingForHour } from "@/lib/utils";

// Beranda & form catat dimuat duluan; sisanya nyusul pas browser nganggur,
// jadi pertama buka ringan tapi pindah tab tetap instan (& tetap offline).
const loadHistory = () => import("@/components/views/history-view");
const loadStats = () => import("@/components/views/stats-view");
const loadProfile = () => import("@/components/views/profile-view");
const loadBulk = () => import("@/components/transaction/bulk-add-sheet");
const loadDetail = () => import("@/components/transaction/transaction-detail-sheet");
const loadBudget = () => import("@/components/budget/budget-manager-sheet");

const HistoryView = dynamic(() => loadHistory().then((m) => m.HistoryView), { ssr: false });
const StatsView = dynamic(() => loadStats().then((m) => m.StatsView), { ssr: false });
const ProfileView = dynamic(() => loadProfile().then((m) => m.ProfileView), { ssr: false });
const BulkAddSheet = dynamic(() => loadBulk().then((m) => m.BulkAddSheet), { ssr: false });
const TransactionDetailSheet = dynamic(() => loadDetail().then((m) => m.TransactionDetailSheet), { ssr: false });
const BudgetManagerSheet = dynamic(() => loadBudget().then((m) => m.BudgetManagerSheet), { ssr: false });

function usePreloadWhenIdle() {
  useEffect(() => {
    const id = window.setTimeout(() => {
      for (const load of [loadHistory, loadStats, loadProfile, loadDetail, loadBulk, loadBudget]) {
        load().catch(() => {}); // offline: dicoba lagi pas beneran dibuka
      }
    }, 2500);
    return () => window.clearTimeout(id);
  }, []);
}

interface HomeClientProps {
  fallbackName: string;
}

export function HomeClient({ fallbackName }: HomeClientProps) {
  const { ready, bootstrapError, household, wallets, categories, members } = useHousehold();
  const { userId } = useCurrentUser();
  const { locked, unlock, ready: pinReady } = usePinLock();
  usePreloadWhenIdle();
  const [tab, setTab] = useState<AppTab>("home");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("this_month");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState<string | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  // Akun (dompet) aktif — transaksi baru & riwayat SELALU scoped ke sini.
  const { active: activeWallet, visibleWallets, setActive } = useActiveWallet(
    household?.id ?? "",
    userId,
    wallets
  );

  if (!pinReady) {
    return <main className="min-h-svh bg-background" />;
  }

  if (locked) {
    return <PinLockScreen onUnlock={unlock} />;
  }

  if (!ready) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background">
        <Mascot className="h-24 w-24" mood="calm" interactive={false} track={false} />
        <p className="text-sm font-semibold text-ink-muted">Nyiapin catatanmu…</p>
      </main>
    );
  }

  if (!household) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <Mascot className="h-28 w-28" mood="worried" track={false} />
        <p className="max-w-xs text-sm text-ink-muted">
          {bootstrapError ?? "Household tidak ditemukan. Coba muat ulang saat online."}
        </p>
      </main>
    );
  }

  function goTab(next: AppTab) {
    setTab(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }

  function openBulk() {
    setAddOpen(false);
    setBulkOpen(true);
  }

  return (
    <div className="theme-main flex min-h-svh bg-background">
      <SyncProvider householdId={household.id} />

      <SideNav
        tab={tab}
        onTabChange={goTab}
        onAdd={() => setAddOpen(true)}
        onBulkAdd={openBulk}
        householdName={household.name}
      />

      <main className="min-w-0 flex-1 pb-32 lg:pb-12">
        <div className="mx-auto w-full max-w-2xl px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 lg:max-w-5xl lg:px-10 lg:pt-8">
          {/* Top bar: sapaan + akun aktif + status sinkron */}
          <div className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">{greetingForHour()},</p>
              <p className="truncate font-display text-xl font-semibold leading-tight text-ink">{fallbackName}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <WalletSwitcher active={activeWallet} wallets={visibleWallets} onSwitch={setActive} />
              <SyncStatusBadge householdId={household.id} compact />
            </div>
          </div>

          <div key={tab} className="animate-enter">
            {tab === "home" && (
              <HomeView
                householdId={household.id}
                categories={categories}
                wallets={wallets}
                members={members}
                currentUserId={userId}
                activeWallet={activeWallet}
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
                onSelectTransaction={setSelectedTransaction}
                onOpenBudget={() => setBudgetSheetOpen(true)}
                onGoHistory={() => goTab("history")}
                onGoStats={() => goTab("stats")}
                onAdd={() => setAddOpen(true)}
              />
            )}
            {tab === "history" && (
              <HistoryView
                householdId={household.id}
                categories={categories}
                wallets={wallets}
                members={members}
                currentUserId={userId}
                activeWallet={activeWallet}
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
                categoryFilter={categoryFilter}
                onCategoryChange={setCategoryFilter}
                userFilter={userFilter}
                onUserFilterChange={setUserFilter}
                onSelectTransaction={setSelectedTransaction}
              />
            )}
            {tab === "stats" && (
              <StatsView
                householdId={household.id}
                categories={categories}
                members={members}
                currentUserId={userId}
                activeWallet={activeWallet}
                dateRange={dateRange}
                onDateRangeChange={setDateRange}
                onOpenBudget={() => setBudgetSheetOpen(true)}
              />
            )}
            {tab === "profile" && userId && (
              <ProfileView
                householdId={household.id}
                householdName={household.name}
                userName={fallbackName}
                userId={userId}
                members={members}
                onOpenBudget={() => setBudgetSheetOpen(true)}
                onOpenBulk={openBulk}
              />
            )}
          </div>
        </div>
      </main>

      <MascotPeek onHome={tab === "home"} />
      <BottomNav tab={tab} onTabChange={goTab} onAdd={() => setAddOpen(true)} />

      {userId && (
        <>
          <QuickAddSheet
            open={addOpen}
            onOpenChange={setAddOpen}
            onSwitchToBulk={openBulk}
            categories={categories}
            activeWallet={activeWallet}
            householdId={household.id}
            userId={userId}
          />
          {bulkOpen && <BulkAddSheet
            open={bulkOpen}
            onOpenChange={setBulkOpen}
            categories={categories}
            activeWallet={activeWallet}
            householdId={household.id}
            userId={userId}
          />}
          {selectedTransaction && <TransactionDetailSheet
            transaction={selectedTransaction}
            categories={categories}
            userId={userId}
            onClose={() => setSelectedTransaction(null)}
          />}
        </>
      )}

      {budgetSheetOpen && <BudgetManagerSheet householdId={household.id} open onOpenChange={setBudgetSheetOpen} />}
    </div>
  );
}
