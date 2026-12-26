import Dexie, { type EntityTable } from "dexie";
import type {
  User,
  Household,
  Wallet,
  Category,
  Transaction,
  Budget,
  Trip,
  TripItem,
  TripSaving,
  RecurringRule,
  Settlement,
  SyncQueueItem,
} from "@/types";

/**
 * MoneyTrackerDB — local-first source of truth.
 *
 * Prinsip: UI SELALU baca dari sini, tidak pernah langsung dari Supabase.
 * Supabase cuma dipakai oleh sync engine (lib/sync/) untuk push/pull di
 * background. Ini yang bikin app tetap instan walau offline total.
 *
 * Index design notes:
 * - `[household_id+deleted_at]` compound index dipakai untuk query list yang
 *   paling sering: "semua transaksi household ini yang belum dihapus".
 * - `date` di-index terpisah untuk filter riwayat by tanggal.
 * - Primary key semua tabel data adalah string UUID yang di-generate di
 *   CLIENT (bukan auto-increment), supaya row bisa dibuat offline tanpa
 *   perlu round-trip ke server dulu untuk dapat ID.
 */
export class MoneyTrackerDB extends Dexie {
  users!: EntityTable<User, "id">;
  households!: EntityTable<Household, "id">;
  wallets!: EntityTable<Wallet, "id">;
  categories!: EntityTable<Category, "id">;
  transactions!: EntityTable<Transaction, "id">;
  budgets!: EntityTable<Budget, "id">;
  trips!: EntityTable<Trip, "id">;
  trip_items!: EntityTable<TripItem, "id">;
  trip_savings!: EntityTable<TripSaving, "id">;
  recurring_rules!: EntityTable<RecurringRule, "id">;
  settlements!: EntityTable<Settlement, "id">;
  sync_queue!: EntityTable<SyncQueueItem, "id">;

  constructor() {
    super("money-tracker-db");

    this.version(1).stores({
      users: "id, household_id",
      households: "id",
      wallets: "id, household_id, [household_id+deleted_at]",
      categories:
        "id, household_id, type, [household_id+deleted_at], [household_id+type+deleted_at]",
      transactions:
        "id, household_id, wallet_id, category_id, date, [household_id+deleted_at], [household_id+date+deleted_at]",
      budgets: "id, household_id, [household_id+month]",
      // ++id = auto-increment, urutan FIFO untuk diproses sync engine
      sync_queue: "++id, entity, entity_id, client_timestamp",
    });

    // v2: tambah index retry_count di sync_queue — dibutuhkan buat query
    // "cari item yang udah stuck exceed max retry" (lib/sync/push.ts
    // resetStuckItems). Dexie migrasi otomatis, data existing user aman.
    this.version(2).stores({
      sync_queue: "++id, entity, entity_id, client_timestamp, retry_count",
    });

    // v3: budgets sekarang beneran dipakai (sebelumnya cuma placeholder
    // dari awal setup). Tambah index deleted_at, konsisten sama pola
    // tabel lain (filter "yang belum dihapus" dan grup per bulan).
    this.version(3).stores({
      budgets:
        "id, household_id, category_id, [household_id+deleted_at], [household_id+month+deleted_at]",
    });

    // v4: fitur Liburan (rencana trip + itinerary/checklist).
    this.version(4).stores({
      trips: "id, household_id",
      trip_items: "id, household_id, trip_id",
    });

    // v5: transaksi rutin, tabungan liburan, pelunasan patungan.
    this.version(5).stores({
      trip_savings: "id, household_id, trip_id",
      recurring_rules: "id, household_id",
      settlements: "id, household_id",
    });
  }
}

export const db = new MoneyTrackerDB();
