"use client";

import { useState } from "react";
import type { Wallet } from "@/types";
import { getActiveWalletId, setActiveWalletId } from "@/lib/wallet/active-wallet";

export function useActiveWallet(
  householdId: string,
  userId: string | null,
  wallets: Wallet[]
) {
  const visibleWallets = wallets.filter(
    (w) => !w.is_archived && (w.owner_user_id === null || w.owner_user_id === userId)
  );

  const [activeId, setActiveId] = useState<string | null>(() =>
    getActiveWalletId(householdId)
  );

  const active =
    visibleWallets.find((w) => w.id === activeId) ?? visibleWallets[0] ?? null;

  function setActive(walletId: string) {
    setActiveId(walletId);
    setActiveWalletId(householdId, walletId);
  }

  return { active, visibleWallets, setActive };
}
