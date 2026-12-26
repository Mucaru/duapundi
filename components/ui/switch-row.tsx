import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function SwitchRow({ icon: Icon, label, hint, on, disabled, onToggle }: { icon: LucideIcon; label: string; hint: string; on: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3.5 text-left disabled:opacity-60">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
      <span className={cn("flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors", on ? "bg-primary" : "bg-border")}>
        <span className={cn("h-5 w-5 rounded-full bg-surface transition-transform", on && "translate-x-5")} />
      </span>
    </button>
  );
}
