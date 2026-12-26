import { db } from "./schema";
import { SYNC_TABLES, type SyncedEntity } from "@/lib/sync/tables";
import type { SyncOperation } from "@/types";

interface BaseRow {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type InputOf<T extends BaseRow> = Omit<T, keyof BaseRow>;

/** Tulis row + antrean sync dalam SATU transaksi Dexie (atomic). */
export async function writeRows(entity: SyncedEntity, operation: SyncOperation, rows: BaseRow[]): Promise<void> {
  if (rows.length === 0) return;
  const now = new Date().toISOString();
  const table = db.table(SYNC_TABLES[entity]);
  await db.transaction("rw", table, db.sync_queue, async () => {
    await table.bulkPut(rows);
    await db.sync_queue.bulkAdd(
      rows.map((row) => ({
        entity,
        entity_id: row.id,
        operation,
        payload: row as unknown as Record<string, unknown>,
        client_timestamp: now,
        retry_count: 0,
        last_error: null,
        last_attempted_at: null,
        created_at: now,
      }))
    );
  });
}

export async function createRows<T extends BaseRow>(entity: SyncedEntity, inputs: InputOf<T>[]): Promise<T[]> {
  // Selisih 1 ms per row: urutan tampil = urutan daftar aslinya.
  const base = Date.now();
  const rows = inputs.map((input, i) => {
    const at = new Date(base + i).toISOString();
    return { ...input, id: crypto.randomUUID(), created_at: at, updated_at: at, deleted_at: null } as unknown as T;
  });
  await writeRows(entity, "create", rows);
  return rows;
}

export async function patchRow<T extends BaseRow>(entity: SyncedEntity, id: string, patch: Partial<InputOf<T>>): Promise<void> {
  const existing = (await db.table(SYNC_TABLES[entity]).get(id)) as T | undefined;
  if (!existing) return;
  await writeRows(entity, "update", [{ ...existing, ...patch, updated_at: new Date().toISOString() }]);
}

export async function removeRow(entity: SyncedEntity, id: string): Promise<void> {
  const existing = (await db.table(SYNC_TABLES[entity]).get(id)) as BaseRow | undefined;
  if (!existing) return;
  const now = new Date().toISOString();
  await writeRows(entity, "delete", [{ ...existing, deleted_at: now, updated_at: now }]);
}
