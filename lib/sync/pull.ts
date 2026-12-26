import { db } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/client";
import { EXTRA_ENTITIES, SYNC_TABLES, type SyncedEntity } from "./tables";
import type { Transaction, Category, Wallet, Budget } from "@/types";

interface SyncedRow {
  id: string;
  updated_at: string;
}

/**
 * Merge row dari server (Realtime maupun reconcile) ke Dexie. Row remote
 * MENANG kalau updated_at server-nya >= punya lokal — whole row, bukan
 * per field (berisiko buat data keuangan).
 *
 * Row yang masih punya antrean di sync_queue DITUNDA, supaya edit lokal
 * yang belum ke-push gak ketiban perubahan luar duluan.
 *
 * Satu transaksi Dexie buat semua row: UI cuma baca ulang SEKALI. Dulu
 * ditulis satu-satu, jadi sync awal ribuan transaksi bikin app macet.
 */
export async function mergeRemoteRows(entity: SyncedEntity, rows: SyncedRow[]): Promise<void> {
  if (rows.length === 0) return;
  const table = db.table<SyncedRow, string>(SYNC_TABLES[entity]);
  await db.transaction("rw", table, db.sync_queue, async () => {
    const queued = await db.sync_queue.where("entity").equals(entity).toArray();
    const pending = new Set(queued.map((i) => i.entity_id));
    const locals = await table.bulkGet(rows.map((r) => r.id));
    const winners = rows.filter((remote, i) => {
      const local = locals[i];
      return (
        !pending.has(remote.id) &&
        (!local || new Date(remote.updated_at) >= new Date(local.updated_at))
      );
    });
    if (winners.length > 0) await table.bulkPut(winners);
  });
}

export const mergeRemoteTransaction = (r: Transaction) => mergeRemoteRows("transaction", [r]);
export const mergeRemoteCategory = (r: Category) => mergeRemoteRows("category", [r]);
export const mergeRemoteWallet = (r: Wallet) => mergeRemoteRows("wallet", [r]);
export const mergeRemoteBudget = (r: Budget) => mergeRemoteRows("budget", [r]);

export function subscribeRealtime(householdId: string): () => void {
  const supabase = createClient();

  const channel = supabase
    .channel(`household:${householdId}:sync`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "transactions",
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        const row = (payload.new ?? payload.old) as Transaction | undefined;
        if (row) void mergeRemoteTransaction(row);
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "categories",
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        const row = (payload.new ?? payload.old) as Category | undefined;
        if (row) void mergeRemoteCategory(row);
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "wallets",
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        const row = (payload.new ?? payload.old) as Wallet | undefined;
        if (row) void mergeRemoteWallet(row);
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "budgets",
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        const row = (payload.new ?? payload.old) as Budget | undefined;
        if (row) void mergeRemoteBudget(row);
      }
    )
    .subscribe();

  // Channel TERPISAH per fitur: kalau tabelnya belum ada / belum masuk
  // publication, Realtime nolak satu channel penuh — transaksi jangan ikut mati.
  const extras = EXTRA_ENTITIES.map((entity) =>
    supabase
      .channel(`household:${householdId}:${entity}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: SYNC_TABLES[entity], filter: `household_id=eq.${householdId}` },
        (payload) => {
          const row = payload.new as SyncedRow | undefined;
          if (row?.id) void mergeRemoteRows(entity, [row]);
        }
      )
      .subscribe()
  );

  return () => {
    supabase.removeChannel(channel);
    extras.forEach((c) => supabase.removeChannel(c));
  };
}

const PAGE_SIZE = 1000; // batas default baris per request di Supabase

/**
 * Ambil SEMUA row yang berubah sejak `since`, per halaman. Tanpa ini,
 * household dengan >1000 transaksi cuma dapet 1000 baris di device baru
 * sementara checkpoint kadung maju — sisanya gak pernah ketarik.
 */
async function fetchChanged(
  table: string,
  householdId: string,
  since: string | null
): Promise<{ rows: SyncedRow[]; ok: boolean }> {
  const supabase = createClient();
  const rows: SyncedRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase.from(table).select("*").eq("household_id", householdId);
    if (since) query = query.gt("updated_at", since);
    const { data, error } = await query
      .order("updated_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) return { rows, ok: false };
    rows.push(...(data as SyncedRow[]));
    if (data.length < PAGE_SIZE) return { rows, ok: true };
  }
}

/**
 * Reconcile satu grup tabel yang berbagi checkpoint. Checkpoint baru =
 * updated_at TERBESAR dari server (bukan jam device, yang bisa meleset),
 * dan cuma maju kalau SEMUA query sukses — kalau ada yang gagal, window
 * yang sama diulang nanti (idempotent) daripada diam-diam kehilangan data.
 */
async function reconcileGroup(
  householdId: string,
  storageKey: string,
  entities: SyncedEntity[]
): Promise<void> {
  const since = localStorage.getItem(storageKey);
  const results = await Promise.all(
    entities.map((e) => fetchChanged(SYNC_TABLES[e], householdId, since))
  );

  let max = since;
  for (const [i, { rows }] of results.entries()) {
    await mergeRemoteRows(entities[i], rows);
    for (const r of rows) if (!max || r.updated_at > max) max = r.updated_at;
  }
  if (max && results.every((r) => r.ok)) localStorage.setItem(storageKey, max);
}

/**
 * Dipanggil tiap kali app kembali online: event yang terjadi pas device
 * offline gak pernah sampai lewat Realtime, jadi harus di-pull manual.
 *
 * Tabel tambahan punya checkpoint sendiri: kalau tabelnya baru ada belakangan
 * (atau error), data lamanya gak kelewat & transaksi gak ikut ketahan.
 */
export async function reconcileAll(householdId: string): Promise<void> {
  await Promise.all([
    reconcileGroup(householdId, `last_reconcile:${householdId}`, ["transaction", "category", "wallet", "budget"]),
    ...EXTRA_ENTITIES.map((e) => reconcileGroup(householdId, `last_reconcile:${SYNC_TABLES[e]}:${householdId}`, [e])),
  ]);
}
