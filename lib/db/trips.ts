import { db } from "./schema";
import type { SyncOperation, Trip, TripItem } from "@/types";

/** Tulis row + outbox dalam satu transaksi Dexie (pola sama kayak tabel lain). */
async function write(
  rows: { entity: "trip" | "trip_item"; operation: SyncOperation; row: Trip | TripItem }[]
): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction("rw", db.trips, db.trip_items, db.sync_queue, async () => {
    for (const { entity, operation, row } of rows) {
      await db.table(entity === "trip" ? "trips" : "trip_items").put(row);
      await db.sync_queue.add({
        entity,
        entity_id: row.id,
        operation,
        payload: row as unknown as Record<string, unknown>,
        client_timestamp: now,
        retry_count: 0,
        last_error: null,
        last_attempted_at: null,
        created_at: now,
      });
    }
  });
}

type Meta = "id" | "created_at" | "updated_at" | "deleted_at";
export type TripInput = Omit<Trip, Meta>;
export type TripItemInput = Omit<TripItem, Meta>;

function meta() {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), created_at: now, updated_at: now, deleted_at: null };
}

export async function createTripLocal(input: TripInput): Promise<Trip> {
  const row: Trip = { ...input, ...meta() };
  await write([{ entity: "trip", operation: "create", row }]);
  return row;
}

export async function updateTripLocal(id: string, patch: Partial<TripInput>): Promise<void> {
  const existing = await db.trips.get(id);
  if (!existing) return;
  const row: Trip = { ...existing, ...patch, updated_at: new Date().toISOString() };
  await write([{ entity: "trip", operation: "update", row }]);
}

/** Item-nya gak perlu ditombstone satu-satu: semua query item lewat trip. */
export async function deleteTripLocal(id: string): Promise<void> {
  const existing = await db.trips.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await write([{ entity: "trip", operation: "delete", row: { ...existing, deleted_at: now, updated_at: now } }]);
}

export async function createTripItemsLocal(inputs: TripItemInput[]): Promise<TripItem[]> {
  // Selisih 1 ms per item: urutan tampil = urutan daftar aslinya.
  const base = Date.now();
  const rows = inputs.map(
    (input, i): TripItem => ({ ...input, ...meta(), created_at: new Date(base + i).toISOString() })
  );
  await write(rows.map((row) => ({ entity: "trip_item" as const, operation: "create" as const, row })));
  return rows;
}

export async function updateTripItemLocal(id: string, patch: Partial<TripItemInput>): Promise<void> {
  const existing = await db.trip_items.get(id);
  if (!existing) return;
  const row: TripItem = { ...existing, ...patch, updated_at: new Date().toISOString() };
  await write([{ entity: "trip_item", operation: "update", row }]);
}

export async function deleteTripItemLocal(id: string): Promise<void> {
  const existing = await db.trip_items.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await write([{ entity: "trip_item", operation: "delete", row: { ...existing, deleted_at: now, updated_at: now } }]);
}
