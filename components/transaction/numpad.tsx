"use client";

import { Delete } from "lucide-react";
import { formatIDR, cn } from "@/lib/utils";

interface NumpadProps {
  value: string; // digit string mentah, misal "15000"
  onChange: (value: string) => void;
  tone?: "income" | "expense" | "neutral";
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"];

export function Numpad({ value, onChange, tone = "neutral" }: NumpadProps) {
  const amount = value ? parseInt(value, 10) : 0;

  function press(key: string) {
    navigator.vibrate?.(5);
    if (key === "del") {
      onChange(value.slice(0, -1));
      return;
    }
    // Batasi 10 digit (cukup untuk 9,999,999,999 — lebih dari cukup untuk personal finance)
    if (value.replace(/^0+/, "").length >= 10) return;
    onChange((value + key).replace(/^0+(?=\d)/, ""));
  }

  return (
    <div>
      <p
        key={value}
        className={cn(
          "animate-number mb-4 truncate text-center font-display text-[2.6rem] font-semibold leading-none tabular-nums",
          amount === 0 ? "text-ink-muted/60" : tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : "text-ink"
        )}
      >
        {formatIDR(amount)}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => press(key)}
            onContextMenu={(e) => {
              if (key === "del") {
                e.preventDefault();
                onChange("");
              }
            }}
            className={cn(
              "tap-feedback flex h-14 items-center justify-center rounded-2xl text-xl font-bold text-ink transition-colors active:bg-border sm:h-[3.75rem]",
              key === "del" ? "bg-transparent text-ink-muted" : "bg-surface-muted"
            )}
            aria-label={key === "del" ? "Hapus digit terakhir (tahan untuk hapus semua)" : `Angka ${key}`}
          >
            {key === "del" ? <Delete className="h-5 w-5" /> : key}
          </button>
        ))}
      </div>
    </div>
  );
}
