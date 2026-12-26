"use client";

import { useState } from "react";
import { ChevronDown, Wallet as WalletIcon, Check } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Wallet } from "@/types";
import { cn } from "@/lib/utils";

interface WalletSwitcherProps {
  active: Wallet | null;
  wallets: Wallet[];
  onSwitch: (walletId: string) => void;
}

export function WalletSwitcher({ active, wallets, onSwitch }: WalletSwitcherProps) {
  const [open, setOpen] = useState(false);

  if (!active) return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="tap-feedback flex h-9 max-w-[11rem] items-center gap-1.5 rounded-full bg-surface-muted px-3 text-xs font-bold text-ink"
        >
          <WalletIcon className="h-3.5 w-3.5 text-primary" />
          <span className="truncate">{active.name}</span>
          {wallets.length > 1 && <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />}
        </button>
      </SheetTrigger>
      {wallets.length > 1 && (
        <SheetContent>
          <SheetTitle className="font-display text-xl font-semibold text-ink">
            Pilih akun
          </SheetTitle>
          <p className="mt-1 text-sm text-ink-muted">
            Transaksi baru & riwayat bakal ngikutin akun yang aktif.
          </p>
          <div className="mt-4 space-y-2">
            {wallets.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  onSwitch(w.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left",
                  w.id === active.id
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface-muted"
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <WalletIcon className="h-4 w-4" />
                </span>
                <span className="flex-1 text-sm font-medium text-ink">{w.name}</span>
                {w.id === active.id && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </SheetContent>
      )}
    </Sheet>
  );
}
