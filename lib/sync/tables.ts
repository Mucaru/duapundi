/** Entity di sync_queue → nama tabel (sama persis di Dexie & Supabase). */
export const SYNC_TABLES = {
  transaction: "transactions",
  category: "categories",
  wallet: "wallets",
  budget: "budgets",
  trip: "trips",
  trip_item: "trip_items",
  trip_saving: "trip_savings",
  recurring: "recurring_rules",
  settlement: "settlements",
} as const;

export type SyncedEntity = keyof typeof SYNC_TABLES;

/** Fitur tambahan: checkpoint & realtime-nya dipisah dari data inti, jadi
 *  migration yang belum dijalankan gak pernah ganggu transaksi. */
export const EXTRA_ENTITIES = ["trip", "trip_item", "trip_saving", "recurring", "settlement"] as const satisfies SyncedEntity[];
