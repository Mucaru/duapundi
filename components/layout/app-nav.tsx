"use client";

import { House, ReceiptText, ChartNoAxesColumn, CircleUserRound, Palmtree, Plus, ListPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Mascot } from "@/components/mascot/mascot";

export type AppTab = "home" | "history" | "stats" | "trips" | "profile";

const TABS: { id: AppTab; label: string; icon: typeof House }[] = [
  { id: "home", label: "Beranda", icon: House },
  { id: "history", label: "Riwayat", icon: ReceiptText },
  { id: "stats", label: "Statistik", icon: ChartNoAxesColumn },
  { id: "trips", label: "Liburan", icon: Palmtree },
  { id: "profile", label: "Akun", icon: CircleUserRound },
];

interface NavProps {
  tab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onAdd: () => void;
  onBulkAdd?: () => void;
}

/**
 * Nav bawah — HP & tablet (< lg). Pill mengambang dengan tombol tambah
 * menonjol di tengah (jempol kanan/kiri sama-sama nyampe).
 */
export function BottomNav({ tab, onTabChange, onAdd }: NavProps) {
  const left = TABS.slice(0, 2);
  const right = TABS.slice(2, 4); // Akun ada di avatar kiri atas

  return (
    <>
    {/* Konten memudar di belakang nav, gak nongol kepotong di bawahnya */}
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-28 bg-gradient-to-t from-background via-background/80 to-transparent lg:hidden" />
    <nav
      aria-label="Navigasi utama"
      // Offset pakai bottom (bukan padding) sesuai panduan edge-to-edge
      // Chrome Android: area di belakang garis gesture HP nampilin
      // background halaman (ikut tema), nav gak "loncat" pas chin gerak.
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
      className="fixed inset-x-0 z-40 px-3 lg:hidden"
    >
      <div className="nav-shell shadow-lift relative mx-auto flex h-[4.25rem] max-w-md items-center rounded-[1.6rem] border border-border px-2">
        {left.map((t) => (
          <NavButton key={t.id} item={t} active={tab === t.id} onClick={() => onTabChange(t.id)} />
        ))}

        <div className="flex w-[4.5rem] shrink-0 justify-center">
          <button
            type="button"
            onClick={onAdd}
            aria-label="Catat transaksi baru"
            className="tap-feedback shadow-lift -mt-7 flex h-[3.75rem] w-[3.75rem] items-center justify-center rounded-[1.35rem] bg-primary text-primary-foreground ring-[5px] ring-background transition-transform hover:-translate-y-0.5"
          >
            <Plus className="h-7 w-7" strokeWidth={2.6} />
          </button>
        </div>

        {right.map((t) => (
          <NavButton key={t.id} item={t} active={tab === t.id} onClick={() => onTabChange(t.id)} />
        ))}
      </div>
    </nav>
    </>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: (typeof TABS)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "tap-feedback group relative flex h-full flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold",
        active ? "text-primary" : "text-ink-muted hover:text-ink"
      )}
    >
      <span
        className={cn(
          "flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300",
          active ? "bg-primary/12 scale-100" : "scale-90"
        )}
      >
        <Icon className="h-[1.2rem] w-[1.2rem]" strokeWidth={active ? 2.4 : 2} />
      </span>
      {item.label}
    </button>
  );
}

/**
 * Sidebar — desktop (lg+). Nav bawah di layar lebar itu jauh dari mata &
 * kursor, jadi pindah ke kiri, plus maskot nongkrong di bawahnya.
 */
export function SideNav({
  tab,
  onTabChange,
  onAdd,
  onBulkAdd,
  householdName,
}: NavProps & { householdName: string }) {
  return (
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-border px-4 py-6 lg:flex">
      <div className="flex items-center gap-2.5 px-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-display text-lg font-bold text-primary-foreground">
          {householdName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-base font-semibold leading-tight text-ink">{householdName}</p>
          <p className="text-[11px] font-medium text-ink-muted">Money Tracker</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="tap-feedback shadow-soft mt-7 flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-bold text-primary-foreground hover:brightness-110"
      >
        <Plus className="h-5 w-5" strokeWidth={2.6} />
        Catat transaksi
      </button>
      {onBulkAdd && (
        <button
          type="button"
          onClick={onBulkAdd}
          className="tap-feedback mt-2 flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-semibold text-ink-muted hover:bg-surface-muted hover:text-ink"
        >
          <ListPlus className="h-4 w-4" />
          Catat banyak sekaligus
        </button>
      )}

      <nav aria-label="Navigasi utama" className="mt-6 space-y-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "tap-feedback flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold",
                active ? "bg-surface text-ink shadow-soft" : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-xl",
                  active ? "bg-primary text-primary-foreground" : "bg-surface-muted"
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              {t.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col items-center pt-8">
        {/* Di Beranda Cemong udah nangkring di kartu saldo — jangan dobel. */}
        {tab !== "home" && (
          <Mascot className="h-28 w-28" bubble="top" listen home lines={["Aku nongkrong di sini ya.", "Klik aku lagi dong!"]} />
        )}
      </div>
    </aside>
  );
}
