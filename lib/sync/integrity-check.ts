import { db } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/client";
import { mergeRemoteRows } from "@/lib/sync/pull";
import { EXTRA_ENTITIES, SYNC_TABLES } from "@/lib/sync/tables";
import { isMissingTableError } from "@/lib/sync/push";

export interface IntegrityReport {
  entity: "transaction" | "category" | "wallet" | "budget" | (typeof EXTRA_ENTITIES)[number];
  localCount: number;
  serverCount: number;
  localOnlyPending: string[]; // ada lokal, gak ada server, TAPI masih di sync_queue — wajar, tinggal nunggu
  localOnlySuspicious: string[]; // ada lokal, gak ada server, DAN gak ada di sync_queue — mencurigakan
  serverOnlyIds: string[]; // ada di server, gak ada lokal — udah otomatis ditarik pas cek ini jalan
  match: boolean;
}

/** Supabase ngebatesin 1000 baris per request → ambil per halaman. */
async function fetchAllIds(table: string, householdId: string) {
  const supabase = createClient();
  const data: { id: string; deleted_at: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await supabase
      .from(table)
      .select("id, deleted_at")
      .eq("household_id", householdId)
      .order("id")
      .range(from, from + 999);
    if (page.error) return { data, error: page.error };
    data.push(...page.data);
    if (page.data.length < 1000) return { data, error: null };
  }
}

/**
 * Bandingin data lokal (Dexie) vs server (Supabase) buat satu household.
 * Cuma bandingin ID dan JUMLAH row yang gak soft-deleted — bukan
 * bandingin isi field satu-satu (itu tanggung jawab conflict resolution
 * yang udah jalan otomatis lewat sync engine). Tujuan tool ini murni
 * ngasih tau "ada yang ketinggalan atau nyangkut, gak" — supaya masalah
 * kayak tombstone yang gagal propagate bisa ketauan PROAKTIF, bukan
 * nunggu user ngeh dari gejala di UI.
 *
 * PENTING: kalau ketemu row yang cuma ada di server (serverOnlyIds),
 * fungsi ini langsung TARIK & MERGE row itu ke Dexie saat itu juga —
 * gak nunggu reconcile biasa. Alasannya: reconcile biasa (`reconcileAll`)
 * cuma narik data yang updated_at-nya LEBIH BARU dari checkpoint
 * terakhir (biar efisien) — row yang kelewat entah kenapa (misal
 * updated_at-nya lebih lama dari checkpoint yang udah kadung maju)
 * gak akan PERNAH ketarik lagi lewat reconcile biasa manapun ke depannya.
 * Integrity check ini jadi "safety net" yang gak peduli checkpoint sama
 * sekali — self-healing tiap kali dijalanin.
 */
export async function runIntegrityCheck(householdId: string): Promise<IntegrityReport[]> {
  const supabase = createClient();
  const reports: IntegrityReport[] = [];

  const pendingQueueIds = new Set(
    (await db.sync_queue.toArray()).map((i) => i.entity_id)
  );

  const configs = [
    {
      entity: "transaction" as const,
      table: "transactions",
      localTable: db.transactions,
    },
    {
      entity: "category" as const,
      table: "categories",
      localTable: db.categories,
    },
    {
      entity: "wallet" as const,
      table: "wallets",
      localTable: db.wallets,
    },
    {
      entity: "budget" as const,
      table: "budgets",
      localTable: db.budgets,
    },
    ...EXTRA_ENTITIES.map((entity) => ({
      entity,
      table: SYNC_TABLES[entity],
      localTable: db.table<{ id: string; deleted_at: string | null }, string>(SYNC_TABLES[entity]),
    })),
  ];

  for (const cfg of configs) {
    const [localRows, serverResult] = await Promise.all([
      cfg.localTable.where("household_id").equals(householdId).toArray(),
      fetchAllIds(cfg.table, householdId),
    ]);

    // Tabelnya belum ada di server: gak ada yang bisa dibandingin.
    if (isMissingTableError(serverResult.error)) continue;

    const localActive = new Set(
      localRows.filter((r) => r.deleted_at === null).map((r) => r.id)
    );
    const serverActive = new Set(
      (serverResult.data ?? [])
        .filter((r: { deleted_at: string | null }) => r.deleted_at === null)
        .map((r: { id: string }) => r.id)
    );

    const localOnly = [...localActive].filter((id) => !serverActive.has(id));
    const localOnlyPending = localOnly.filter((id) => pendingQueueIds.has(id));
    const localOnlySuspicious = localOnly.filter((id) => !pendingQueueIds.has(id));
    const serverOnlyIds = [...serverActive].filter((id) => !localActive.has(id));

    // Self-heal: tarik row penuh buat tiap id yang cuma ada di server,
    // merge langsung sekarang. Gak nunggu apapun.
    if (serverOnlyIds.length > 0) {
      // Per 100 id, biar URL request-nya gak kepanjangan.
      for (let i = 0; i < serverOnlyIds.length; i += 100) {
        const { data: fullRows } = await supabase
          .from(cfg.table)
          .select("*")
          .in("id", serverOnlyIds.slice(i, i + 100));
        await mergeRemoteRows(cfg.entity, fullRows ?? []);
      }
    }

    reports.push({
      entity: cfg.entity,
      localCount: localActive.size,
      serverCount: serverActive.size,
      localOnlyPending,
      localOnlySuspicious,
      serverOnlyIds,
      match: localOnlySuspicious.length === 0 && serverOnlyIds.length === 0,
    });
  }

  return reports;
}
