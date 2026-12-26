import type { Settlement, Transaction } from "@/types";

export interface SplitMember {
  id: string;
  name: string;
}

/** Pilihan patungan di form. share null = bagi rata. */
export interface SplitValue {
  payerId: string;
  /** Bagian orang yang GAK bayar */
  share: number | null;
}

export const halfOf = (amount: number) => Math.floor(amount / 2);

/** Pilihan form → kolom transaksi. Yang bayar jadi user_id-nya. */
export function splitFields(
  value: SplitValue | null,
  amount: number,
  members: SplitMember[],
  fallbackUserId: string
): Pick<Transaction, "user_id" | "is_shared" | "split_with"> {
  const other = value && members.find((m) => m.id !== value.payerId);
  if (!value || !other) return { user_id: fallbackUserId, is_shared: false, split_with: null };
  const share = Math.min(value.share ?? halfOf(amount), amount);
  return { user_id: value.payerId, is_shared: true, split_with: [{ user_id: other.id, amount: share }] };
}

export function splitValueOf(tx: Transaction): SplitValue | null {
  const share = tx.is_shared ? tx.split_with?.[0]?.amount : undefined;
  if (share === undefined) return null;
  return { payerId: tx.user_id, share: share === halfOf(tx.amount) ? null : share };
}

/** Positif = `otherId` utang ke `meId`; negatif = sebaliknya. */
export function netDebt(txs: Transaction[], settlements: Settlement[], meId: string, otherId: string): number {
  let net = 0;
  for (const t of txs) {
    for (const s of t.split_with ?? []) {
      if (t.user_id === meId && s.user_id === otherId) net += s.amount;
      else if (t.user_id === otherId && s.user_id === meId) net -= s.amount;
    }
  }
  for (const s of settlements) {
    if (s.from_user_id === otherId && s.to_user_id === meId) net -= s.amount;
    else if (s.from_user_id === meId && s.to_user_id === otherId) net += s.amount;
  }
  return net;
}
