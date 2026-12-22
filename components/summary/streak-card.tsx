"use client";

import { Check, Flame, Plus } from "lucide-react";
import type { StreakInfo } from "@/lib/streak";
import { cn, parseLocalDate } from "@/lib/utils";

/** Pemicu kebiasaan: 7 hari terakhir + ajakan nyatet kalau hari ini kosong. */
export function StreakCard({ streak, onAdd }: { streak: StreakInfo | undefined; onAdd: () => void }) {
  if (!streak) {
    return <div className="h-[9.75rem] animate-pulse rounded-[1.75rem] bg-surface-muted" aria-busy="true" />;
  }

  const { days, todayCount, week, nextMilestone } = streak;
  const fed = todayCount > 0;
  const left = nextMilestone ? nextMilestone - days : 0;

  const title = fed ? "Cemong kenyang hari ini" : "Cemong belum makan";
  const hint = fed
    ? nextMilestone
      ? `${todayCount} catatan · ${left} hari lagi ke ${nextMilestone} hari beruntun`
      : `${todayCount} catatan hari ini`
    : days > 0
      ? `Catat satu biar ${days} hari beruntunmu lanjut`
      : "Satu catatan, satu ikan buat dia";

  return (
    <section aria-label="Kebiasaan nyatet" className="theme-surface rounded-[1.75rem] border border-border bg-surface p-4 sm:p-5">
      <div className="flex min-h-10 items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight text-ink">{title}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>
        </div>
        {fed ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent-warm-soft px-3 py-1.5 text-sm font-bold tabular-nums text-ink">
            <Flame className="h-4 w-4 text-accent-warm" aria-hidden="true" />
            {days} hari
          </span>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            className="tap-feedback flex h-10 shrink-0 items-center gap-1 rounded-full bg-primary pl-3 pr-4 text-sm font-bold text-primary-foreground"
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden="true" />
            Catat
          </button>
        )}
      </div>

      <ul className="mt-4 grid grid-cols-7 gap-1">
        {week.map(({ date, count }, i) => {
          const isToday = i === week.length - 1;
          const d = parseLocalDate(date);
          return (
            <li key={date} className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full",
                  count > 0
                    ? "bg-primary text-primary-foreground"
                    : isToday
                      ? "border-2 border-dashed border-primary"
                      : "bg-surface-muted"
                )}
              >
                {count > 0 && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
                <span className="sr-only">
                  {d.toLocaleDateString("id-ID", { weekday: "long" })}: {count > 0 ? `${count} catatan` : "kosong"}
                </span>
              </span>
              <span aria-hidden="true" className={cn("text-[11px] font-semibold", isToday ? "text-ink" : "text-ink-muted")}>
                {d.toLocaleDateString("id-ID", { weekday: "short" })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
