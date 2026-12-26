"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/schema";
import type { Transaction, Trip, TripItem, TripSaving } from "@/types";

export interface TripData {
  trip: Trip;
  items: TripItem[];
  savings: TripSaving[];
}

/** Semua trip + isinya + transaksi yang ketaut. 100% lokal (Dexie). */
export function useTrips(householdId: string): { trips: TripData[]; txById: Map<string, Transaction> } | undefined {
  return useLiveQuery(async () => {
    const [trips, items, savings] = await Promise.all([
      db.trips.where("household_id").equals(householdId).filter((t) => t.deleted_at === null).toArray(),
      db.trip_items.where("household_id").equals(householdId).filter((i) => i.deleted_at === null).toArray(),
      db.trip_savings.where("household_id").equals(householdId).filter((s) => s.deleted_at === null).toArray(),
    ]);
    const txIds = items.flatMap((i) => (i.transaction_id ? [i.transaction_id] : []));
    const txs = (await db.transactions.bulkGet(txIds)).filter((t) => t !== undefined && t.deleted_at === null);
    return {
      trips: trips
        .sort((a, b) => a.start_date.localeCompare(b.start_date))
        .map((trip) => ({ trip, items: items.filter((i) => i.trip_id === trip.id), savings: savings.filter((s) => s.trip_id === trip.id) })),
      txById: new Map(txs.map((t) => [t!.id, t!])),
    };
  }, [householdId]);
}
