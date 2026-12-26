"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Cloud, CloudOff, RefreshCw, CloudAlert } from "lucide-react";
import { db } from "@/lib/db/schema";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useIsSyncing } from "@/hooks/use-is-syncing";
import { MAX_RETRY } from "@/lib/sync/push";
import { cn } from "@/lib/utils";
import { SyncLogSheet } from "./sync-log-sheet";

export function SyncStatusBadge({ householdId, compact = false }: { householdId: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const isSyncing = useIsSyncing();
  const queueItems = useLiveQuery(() => db.sync_queue.toArray(), []) ?? [];
  const pendingCount = queueItems.length;
  const stuckCount = queueItems.filter((i) => i.retry_count >= MAX_RETRY).length;

  let label = "Tersinkron";
  let tone = "text-income";
  let Icon = Cloud;

  if (stuckCount > 0) {
    label = `${stuckCount} gagal sync`;
    tone = "text-danger";
    Icon = CloudAlert;
  } else if (!isOnline) {
    label = pendingCount > 0 ? `Offline · ${pendingCount} antre` : "Offline";
    tone = "text-ink-muted";
    Icon = CloudOff;
  } else if (isSyncing) {
    label = pendingCount > 0 ? `Sinkron ${pendingCount}…` : "Sinkron…";
    tone = "text-accent-warm";
    Icon = RefreshCw;
  } else if (pendingCount > 0) {
    label = `${pendingCount} belum sync`;
    tone = "text-accent-warm";
    Icon = RefreshCw;
  }

  // Di header, status rutin cukup ikon: lebarnya tetap, layout gak goyang.
  const quiet = compact && stuckCount === 0 && isOnline;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={label}
        aria-label={`Status sinkron: ${label}`}
        className={cn(
          "tap-feedback flex h-9 items-center gap-1.5 rounded-full bg-surface-muted text-xs font-semibold text-ink-muted hover:text-ink",
          quiet ? "w-9 justify-center" : "px-3"
        )}
      >
        <Icon className={cn("h-4 w-4", tone, isSyncing && "animate-spin")} />
        {!quiet && <span className="whitespace-nowrap">{label}</span>}
      </button>
      <SyncLogSheet open={open} onOpenChange={setOpen} householdId={householdId} />
    </>
  );
}
