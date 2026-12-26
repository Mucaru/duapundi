"use client";

import { useState } from "react";
import {
  Tags,
  Wallet as WalletIcon,
  Lock,
  Users,
  LogOut,
  ChevronRight,
  PiggyBank,
  Check,
  Repeat,
  HandCoins,
  ListPlus,
} from "lucide-react";
import { CategoryManagerSheet } from "@/components/category/category-manager-sheet";
import { WalletManagerSheet } from "@/components/wallet/wallet-manager-sheet";
import { PinSettingsSheet } from "@/components/pin/pin-settings-sheet";
import { InviteSheet } from "@/components/household/invite-sheet";
import { Mascot } from "@/components/mascot/mascot";
import { signOut } from "@/actions/auth";
import { THEMES, type ThemeId } from "@/lib/theme/themes";
import { useTheme } from "@/hooks/use-theme";
import { disablePush } from "@/lib/push/client";
import type { Category, Transaction, Wallet } from "@/types";
import { CemongSection } from "@/components/profile/cemong-section";
import { RecurringSheet } from "@/components/recurring/recurring-sheet";
import { PatunganSheet } from "@/components/patungan/patungan-sheet";
import { cn } from "@/lib/utils";

type ActiveSheet = "category" | "wallet" | "pin" | "invite" | "recurring" | "patungan" | null;

interface ProfileViewProps {
  householdId: string;
  householdName: string;
  userName: string;
  userId: string;
  members: { id: string; name: string }[];
  categories: Category[];
  wallets: Wallet[];
  activeWallet: Wallet | null;
  onSelectTransaction: (t: Transaction) => void;
  onOpenBudget: () => void;
  onOpenBulk: () => void;
}

export function ProfileView({
  householdId,
  householdName,
  userName,
  userId,
  members,
  categories,
  wallets,
  activeWallet,
  onSelectTransaction,
  onOpenBudget,
  onOpenBulk,
}: ProfileViewProps) {
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);

  const groups: { title: string; rows: { label: string; hint: string; icon: typeof Tags; onClick: () => void }[] }[] = [
    {
      title: "Catatan",
      rows: [
        { label: "Kategori", hint: "Tambah, ubah warna, favorit", icon: Tags, onClick: () => setActiveSheet("category") },
        { label: "Akun & dompet", hint: "Cash, e-wallet, rekening", icon: WalletIcon, onClick: () => setActiveSheet("wallet") },
        { label: "Transaksi rutin", hint: "Gaji, kos, langganan otomatis", icon: Repeat, onClick: () => setActiveSheet("recurring") },
        { label: "Patungan", hint: "Siapa utang siapa, tandai lunas", icon: HandCoins, onClick: () => setActiveSheet("patungan") },
        { label: "Budget bulanan", hint: "Batas per kategori", icon: PiggyBank, onClick: onOpenBudget },
        { label: "Catat banyak sekaligus", hint: "Antrian beberapa transaksi", icon: ListPlus, onClick: onOpenBulk },
      ],
    },
    {
      title: "Keamanan & berbagi",
      rows: [
        { label: "Kunci PIN", hint: "Kunci app tiap dibuka", icon: Lock, onClick: () => setActiveSheet("pin") },
        { label: "Household", hint: "Undang pasangan / keluar", icon: Users, onClick: () => setActiveSheet("invite") },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <section className="theme-card-shell shadow-lift relative flex items-center gap-4 overflow-hidden rounded-[2rem] p-5 sm:p-6">
        <Mascot home className="h-24 w-24 shrink-0 sm:h-28 sm:w-28" mood="happy" bubble="right" lines={[`Hai ${userName}!`, "Aku Cemong, penjaga dompet kalian.", "Ganti tema, aku ikut ganti baju lho."]} />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-hero-ink/65">Household</p>
          <p className="truncate font-display text-2xl font-semibold leading-tight">{householdName}</p>
          <div className="mt-3 flex items-center">
            {members.slice(0, 5).map((m, i) => (
              <span
                key={m.id}
                title={m.name}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 border-hero bg-hero-ink text-xs font-bold text-hero",
                  i > 0 && "-ml-2"
                )}
              >
                {m.name.charAt(0).toUpperCase()}
              </span>
            ))}
            <span className="ml-2 text-xs font-semibold text-hero-ink/75">
              {members.length} anggota{members.some((m) => m.id === userId) ? " · termasuk kamu" : ""}
            </span>
          </div>
        </div>
      </section>

      <ThemeSection />
      <CemongSection />

      <div className="grid gap-6 md:grid-cols-2 md:items-start">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">{g.title}</h2>
            <div className="theme-surface divide-y divide-border overflow-hidden rounded-[1.5rem] border border-border bg-surface">
              {g.rows.map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.onClick}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-muted"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-primary">
                    <row.icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{row.label}</span>
                    <span className="block truncate text-xs text-ink-muted">{row.hint}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <form
        action={async () => {
          // Pengingat akun ini jangan nyasar ke orang berikutnya di HP ini
          await disablePush().catch(() => {});
          await signOut();
        }}
      >
        <button
          type="submit"
          className="tap-feedback flex w-full items-center justify-center gap-2 rounded-[1.5rem] border border-border py-3.5 text-sm font-bold text-danger hover:bg-expense-soft"
        >
          <LogOut className="h-4 w-4" />
          Keluar akun
        </button>
      </form>

      {activeSheet === "recurring" && (
        <RecurringSheet householdId={householdId} userId={userId} categories={categories} wallets={wallets} activeWallet={activeWallet} onClose={() => setActiveSheet(null)} />
      )}
      {activeSheet === "patungan" && (
        <PatunganSheet
          householdId={householdId}
          meId={userId}
          members={members}
          onClose={() => setActiveSheet(null)}
          onOpenTx={(t) => {
            setActiveSheet(null);
            onSelectTransaction(t);
          }}
        />
      )}
      <CategoryManagerSheet
        householdId={householdId}
        open={activeSheet === "category"}
        onOpenChange={(o) => setActiveSheet(o ? "category" : null)}
      />
      <WalletManagerSheet
        householdId={householdId}
        userId={userId}
        members={members}
        open={activeSheet === "wallet"}
        onOpenChange={(o) => setActiveSheet(o ? "wallet" : null)}
      />
      <PinSettingsSheet open={activeSheet === "pin"} onOpenChange={(o) => setActiveSheet(o ? "pin" : null)} />
      <InviteSheet open={activeSheet === "invite"} onOpenChange={(o) => setActiveSheet(o ? "invite" : null)} />
    </div>
  );
}

/**
 * Picker tema — tiap kartu di-render PAKAI token tema itu sendiri
 * (data-theme di elemennya), jadi preview = tampilan asli, bukan
 * tebakan dari 3 titik warna.
 */
function ThemeSection() {
  const { theme, setTheme } = useTheme();
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Tema tampilan</h2>
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-6">
        {THEMES.map((t) => (
          <ThemeCard key={t.id} id={t.id} name={t.name} tagline={t.tagline} active={theme === t.id} onPick={() => setTheme(t.id)} />
        ))}
      </div>
    </section>
  );
}

function ThemeCard({
  id,
  name,
  tagline,
  active,
  onPick,
}: {
  id: ThemeId;
  name: string;
  tagline: string;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-theme={id}
      onClick={onPick}
      aria-pressed={active}
      className={cn(
        "tap-feedback relative w-36 shrink-0 snap-start overflow-hidden rounded-[1.5rem] border-2 bg-background p-2.5 text-left text-ink sm:w-auto",
        active ? "border-primary" : "border-border"
      )}
    >
      {active && (
        <span className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-3 w-3" strokeWidth={3} />
        </span>
      )}
      <div className="theme-card-shell relative h-16 rounded-2xl" style={{ animation: "none" }}>
        <Mascot themeOverride={id} interactive={false} track={false} mood="happy" className="absolute -bottom-2 right-1 h-14 w-14" />
        <div className="absolute left-2.5 top-2.5 space-y-1">
          <div className="h-1.5 w-8 rounded-full bg-hero-ink/50" />
          <div className="h-2.5 w-12 rounded-full bg-hero-ink" />
        </div>
      </div>
      <div className="mt-2 flex gap-1">
        <span className="h-2 flex-1 rounded-full bg-surface-muted" />
        <span className="h-2 w-5 rounded-full bg-accent-warm" />
      </div>
      <p className="mt-2 text-sm font-bold">{name}</p>
      <p className="truncate text-[11px] text-ink-muted">{tagline}</p>
    </button>
  );
}
