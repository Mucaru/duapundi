function storageKey(householdId: string): string {
  return `active_wallet:${householdId}`;
}

export function getActiveWalletId(householdId: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(storageKey(householdId));
}

export function setActiveWalletId(householdId: string, walletId: string): void {
  localStorage.setItem(storageKey(householdId), walletId);
}
