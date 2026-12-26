import { db } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/client";
import { SYNC_TABLES } from "./tables";
import type { SyncQueueItem, SyncEntity, Budget } from "@/types";

export const MAX_RETRY = 8;

/** Backoff eksponensial ringan: 2s, 4s, 8s, ... maksimal 2 menit. */
function backoffMs(retryCount: number): number {
  return Math.min(2000 * 2 ** retryCount, 120_000);
}

/** Tabel yang belum ada di server (migration belum dijalankan) → kapan
 *  boleh dicoba lagi. Bukan salah datanya, jadi gak ngabisin jatah retry. */
const missingUntil = new Map<string, number>();
const MISSING_TABLE_RECHECK_MS = 60_000;

export function isMissingTableError(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === "PGRST205" || code === "42P01";
}

async function updateLocalTimestamp(entity: SyncEntity, id: string, updatedAt: string): Promise<void> {
  if (entity === "household") return;
  await db.table(SYNC_TABLES[entity]).update(id, { updated_at: updatedAt });
}

async function softDeleteOrphanLocal(entity: SyncEntity, id: string): Promise<void> {
  if (entity === "household") return;
  const now = new Date().toISOString();
  await db.table(SYNC_TABLES[entity]).update(id, { deleted_at: now, updated_at: now });
}

/**
 * Proses satu item queue. Return true kalau sukses (item dihapus dari
 * queue), false kalau gagal (item di-update dgn retry_count++).
 *
 * Prinsip penting: setelah push sukses, kita OVERWRITE updated_at lokal
 * dengan nilai dari server (bukan dari client) — supaya conflict
 * resolution ke depan selalu bandingin timestamp yang authoritative,
 * bukan jam device yang bisa salah/beda-beda.
 */
async function processItem(item: SyncQueueItem): Promise<boolean> {
  const supabase = createClient();
  const table = item.entity === "household" ? null : SYNC_TABLES[item.entity];

  if (!table) {
    // household belum ditangani sync engine — di luar scope MVP saat ini.
    return true;
  }

  try {
    if (item.operation === "create") {
      const payload = { ...item.payload };
      delete payload.updated_at; // biar trigger server yang isi, bukan client

      const { data, error } = await supabase
        .from(table)
        .insert(payload)
        .select()
        .single();

      if (error) {
        if (error.code === "23505") {
          // Unique violation. Ada 2 skenario beda penyebabnya:
          //
          // (a) Konflik di kolom `id` — insert kita SEBELUMNYA sebenernya
          // udah sukses di server, cuma response-nya gak sempat nyampe ke
          // client (koneksi kepotong tepat setelah server proses).
          //
          // (b) Khusus budget: konflik di unique constraint
          // (household_id, category_id, month) — row yang ketabrak itu
          // punya id BEDA, biasanya kejadian kalau 2 device nyaris
          // bareng-bareng bikin budget buat kategori+bulan yang sama.
          // Lookup by id doang gak bakal nemu apa-apa buat kasus ini.
          const { data: byId } = await supabase
            .from(table)
            .select("*")
            .eq("id", item.entity_id)
            .maybeSingle();

          if (byId) {
            // Row-nya udah ada di server: kiriman kita yang lalu, atau
            // transaksi rutin yang keduluan device lain (mungkin udah diedit
            // / dihapus di sana). Server yang bener, kecuali masih ada
            // perubahan lokal yang ngantre sesudah ini.
            const queued = await db.sync_queue.where("entity_id").equals(item.entity_id).count();
            if (queued <= 1) await db.table(table).put(byId);
            return true;
          }

          if (item.entity === "budget") {
            const p = item.payload as {
              household_id: string;
              category_id: string;
              month: string;
            };
            const { data: byCompositeKey } = await supabase
              .from("budgets")
              .select("*")
              .eq("household_id", p.household_id)
              .eq("category_id", p.category_id)
              .eq("month", p.month)
              .maybeSingle();

            if (byCompositeKey) {
              // Row lokal kita (dengan id kita sendiri) itu duplikat yang
              // gak valid — row ASLI di server pakai id yang beda (punya
              // device lain). Buang duplikat lokal, adopsi row server.
              await db.budgets.delete(item.entity_id);
              await db.budgets.put(byCompositeKey as Budget);
            }
          }

          return true;
        }
        throw error;
      }
      await updateLocalTimestamp(item.entity, item.entity_id, (data as { updated_at: string }).updated_at);
      return true;
    }

    if (item.operation === "update") {
      const payload = { ...item.payload };
      delete payload.updated_at;
      delete payload.id;
      delete payload.created_at;

      const { data, error } = await supabase
        .from(table)
        .update(payload)
        .eq("id", item.entity_id)
        .select()
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          // Row target gak ada di server sama sekali — data lokal ini
          // "hantu" (kemungkinan besar row-nya dihapus manual dari
          // database, di luar app). Retry gak akan pernah berhasil karena
          // target-nya emang gak ada. Coba insert ulang sebagai tombstone
          // (soft-deleted) dari data lokal yang masih kita punya, biar
          // device lain juga ikut tau row ini harus dianggap terhapus —
          // bukan cuma soft-delete lokal doang yang gak ke-propagate.
          await softDeleteOrphanLocal(item.entity, item.entity_id);
          const orphanNow = new Date().toISOString();
          const tombstonePayload: Record<string, unknown> = {
            ...item.payload,
            deleted_at: orphanNow,
          };
          delete tombstonePayload.updated_at;
          const { error: insertError } = await supabase.from(table).insert(tombstonePayload);
          if (insertError && process.env.NODE_ENV !== "production") {
            // eslint-disable-next-line no-console
            console.warn(
              "[sync] gak bisa bikin tombstone buat row hantu (update):",
              insertError.message
            );
          }
          return true;
        }
        throw error;
      }
      await updateLocalTimestamp(item.entity, item.entity_id, (data as { updated_at: string }).updated_at);
      return true;
    }

    if (item.operation === "delete") {
      const { data, error } = await supabase
        .from(table)
        .update({
          deleted_at: item.payload.deleted_at,
          ...(item.entity === "transaction"
            ? { edited_by_user_id: (item.payload as { edited_by_user_id?: string }).edited_by_user_id }
            : {}),
        })
        .eq("id", item.entity_id)
        .select()
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          // Row target gak ada di server SAMA SEKALI (bukan cuma belum
          // di-update ke deleted_at) — kemungkinan besar kena hard-delete
          // manual sebelum tombstone sempat kebentuk. Kalau kita cuma
          // "return true" di sini tanpa nulis apapun ke server, device
          // LAIN yang masih nyimpen copy row ini gak akan PERNAH tau row
          // itu harus dihapus — gak ada apapun yang berubah buat mereka
          // reconcile. Jadi INSERT ulang row ini sebagai tombstone
          // (deleted_at udah keisi dari awal) memakai payload penuh yang
          // sekarang selalu dikirim — biar propagate ke device lain.
          const insertPayload = { ...item.payload };
          delete insertPayload.updated_at; // biar trigger server yang isi

          const { error: insertError } = await supabase
            .from(table)
            .insert(insertPayload);

          if (insertError) {
            // Insert tombstone juga gagal (misal FK ke wallet/kategori yang
            // udah gak ada juga) — gak ada cara lain, terima inkonsistensi
            // lokal-only sebagai limitasi yang diketahui, tapi jangan retry
            // selamanya karena percobaan berikutnya juga bakal gagal sama.
            if (process.env.NODE_ENV !== "production") {
              // eslint-disable-next-line no-console
              console.warn(
                "[sync] gak bisa bikin tombstone buat row yang udah hilang total dari server:",
                insertError.message
              );
            }
          }
          return true;
        }
        throw error;
      }
      await updateLocalTimestamp(item.entity, item.entity_id, (data as { updated_at: string }).updated_at);
      return true;
    }

    return true;
  } catch (err) {
    if (isMissingTableError(err)) {
      missingUntil.set(item.entity, Date.now() + MISSING_TABLE_RECHECK_MS);
      await db.sync_queue.update(item.id!, {
        last_error: "Tabel di server belum siap. Data aman di device ini & dikirim otomatis nanti.",
      });
      return false;
    }
    // JANGAN log 'err' mentah ke console di production — bisa berisi
    // payload transaksi (data keuangan). Log pesan generik saja.
    // PENTING: PostgrestError dari Supabase (yang kita `throw` di atas
    // pas ada error dari .insert()/.update()) itu PLAIN OBJECT
    // {message, details, hint, code} — BUKAN instance dari class Error
    // bawaan JS. Cek `err instanceof Error` doang bakal gagal buat
    // kasus ini dan jatuh ke "unknown_error" generik, kehilangan pesan
    // asli yang sebenarnya paling penting buat debugging (contoh nyata:
    // "unknown_error" nutupin pesan constraint violation yang
    // sebenarnya kasih tau kenapa insert budget gagal terus).
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "unknown_error";
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.warn(
        `[sync] gagal ${item.operation} ${item.entity} (id disembunyikan): ${message}`
      );
    }
    await db.sync_queue.update(item.id!, {
      retry_count: item.retry_count + 1,
      last_error: message.slice(0, 200),
      last_attempted_at: new Date().toISOString(),
    });
    return false;
  }
}

/**
 * Reset item yang udah exceed MAX_RETRY balik ke retry_count 0, dipanggil
 * sekali tiap kali sync engine start (app dibuka). Kenapa perlu: item yang
 * "gagal permanen" bisa aja penyebabnya udah gak berlaku lagi (misal: bug
 * di processItem-nya sendiri udah kefix lewat update app, atau row yang
 * ditarget ternyata sekarang udah valid). Tanpa ini, item stuck bakal
 * nyantol selamanya walau akar masalahnya udah beres.
 */
export async function resetStuckItems(): Promise<number> {
  const stuck = await db.sync_queue.where("retry_count").aboveOrEqual(MAX_RETRY).toArray();
  for (const item of stuck) {
    await db.sync_queue.update(item.id!, {
      retry_count: 0,
      last_error: null,
      last_attempted_at: null,
    });
  }
  return stuck.length;
}

/**
 * Proses seluruh queue urut FIFO (client_timestamp). Berhenti kalau
 * ketemu item yang udah exceed MAX_RETRY (anggap perlu intervensi
 * manual / tunggu retry_count di-reset), tapi tetap lanjut proses item
 * lain yang belum exceed — satu transaksi "macet" gak boleh nge-block
 * semua transaksi lain yang sehat.
 *
 * Urutan PER ROW tetap dijaga:
 * - Create yang belum sukses nahan semua perubahan sesudahnya buat row itu
 *   (dan item trip nunggu trip-nya). Tanpa ini, update nyalip duluan,
 *   server jawab "row gak ada", lalu data lokal ikut ditombstone.
 * - Update lama yang udah disusul perubahan lebih baru dibuang: payload
 *   selalu full row, jadi ngirim yang lama telat = nimpa data baru.
 */
export async function flushQueue(): Promise<{ processed: number; failed: number }> {
  const items = await db.sync_queue.orderBy("client_timestamp").toArray();
  let processed = 0;
  let failed = 0;

  const keyOf = (i: SyncQueueItem) => `${i.entity}:${i.entity_id}`;
  const latestId = new Map(items.map((i) => [keyOf(i), i.id]));
  const waiting = new Set<string>(); // row yang create-nya belum nyampe server

  for (const item of items) {
    const key = keyOf(item);
    if (waiting.has(key)) continue;
    if (item.operation !== "create" && latestId.get(key) !== item.id) {
      await db.sync_queue.delete(item.id!);
      continue;
    }
    const parentKey = item.payload.trip_id ? `trip:${item.payload.trip_id}` : null;
    // Dianggap nunggu dulu; dicabut di bawah kalau push-nya sukses.
    if (item.operation === "create") waiting.add(key);
    if (parentKey && waiting.has(parentKey)) continue;
    if ((missingUntil.get(item.entity) ?? 0) > Date.now()) continue;

    if (item.retry_count >= MAX_RETRY) {
      failed++;
      continue;
    }
    // Backoff: skip item yang baru gagal dan belum waktunya dicoba lagi.
    // Dihitung dari percobaan TERAKHIR (last_attempted_at), bukan dari
    // waktu item pertama kali di-queue (created_at) — kalau pakai
    // created_at, elapsed time terus membesar seiring waktu sementara
    // backoffMs di-cap 2 menit, jadi begitu item udah nangkring >2 menit
    // backoff-nya efektif gak berlaku lagi (retry tiap poll cycle,
    // ngalahin tujuan backoff itu sendiri).
    if (item.retry_count > 0 && item.last_attempted_at) {
      const elapsed = Date.now() - new Date(item.last_attempted_at).getTime();
      if (elapsed < backoffMs(item.retry_count)) {
        continue;
      }
    }

    const ok = await processItem(item);
    if (ok) {
      waiting.delete(key);
      await db.sync_queue.delete(item.id!);
      processed++;
    } else {
      failed++;
    }
  }

  return { processed, failed };
}
