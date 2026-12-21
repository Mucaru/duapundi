"use client";

import { useState } from "react";
import { PinPad } from "./pin-pad";
import { verifyPin, markUnlocked } from "@/lib/pin";
import { cn } from "@/lib/utils";
import { Mascot } from "@/components/mascot/mascot";

interface PinLockScreenProps {
  onUnlock: () => void;
}

export function PinLockScreen({ onUnlock }: PinLockScreenProps) {
  const [error, setError] = useState(false);
  const [key, setKey] = useState(0); // force remount PinPad biar dot ke-reset setelah salah

  async function handleComplete(pin: string) {
    const valid = await verifyPin(pin);
    if (valid) {
      markUnlocked();
      onUnlock();
    } else {
      setError(true);
      setKey((k) => k + 1);
      navigator.vibrate?.([30, 40, 30]);
      setTimeout(() => setError(false), 900);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-y-auto bg-background px-6 py-8">
      <Mascot
        className="mb-4 h-28 w-28"
        mood={error ? "worried" : "calm"}
        bubble="right"
        lines={["Psst, PIN-nya cuma kamu yang tau.", "Aku jagain dompetnya kok."]}
      />
      <p className="font-display text-[1.75rem] font-semibold text-ink">Masukkan PIN</p>
      <p className={cn("mb-8 mt-1 text-sm font-medium", error ? "text-danger" : "text-ink-muted")}>
        {error ? "PIN salah, coba lagi ya." : "Buka Money Tracker kamu"}
      </p>
      <PinPad key={key} onComplete={handleComplete} error={error} />
    </div>
  );
}
