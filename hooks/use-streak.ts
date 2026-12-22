"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { loadStreak, type StreakInfo } from "@/lib/streak";
import { localISODate } from "@/lib/utils";

export function useStreak(householdId: string): StreakInfo | undefined {
  const today = localISODate();
  return useLiveQuery(() => loadStreak(householdId, today), [householdId, today]);
}
