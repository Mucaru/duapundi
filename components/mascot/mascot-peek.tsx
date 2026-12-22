"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { MASCOT_EVENT, Mascot, type CheerDetail } from "./mascot";

/**
 * Cemong nongol dari balik nav bawah tiap transaksi kesimpen, khusus kalau
 * maskot utama di Beranda lagi gak keliatan (tab lain / udah ke-scroll) —
 * biar nyatet dari mana pun tetap ada yang nyemangatin.
 */
export function MascotPeek({ onHome }: { onHome: boolean }) {
  const [peek, setPeek] = useState<{ id: number; line: string } | null>(null);

  useEffect(() => {
    let timer = 0;
    function onCheer(e: Event) {
      if (onHome && window.scrollY < 140) return;
      const line = (e as CustomEvent<CheerDetail>).detail?.line ?? "Nyam! Kecatet.";
      window.clearTimeout(timer);
      setPeek((p) => ({ id: (p?.id ?? 0) + 1, line }));
      timer = window.setTimeout(() => setPeek(null), 4200);
    }
    window.addEventListener(MASCOT_EVENT, onCheer);
    return () => {
      window.removeEventListener(MASCOT_EVENT, onCheer);
      window.clearTimeout(timer);
    };
  }, [onHome]);

  if (!peek) return null;
  return (
    <div
      className={cn(
        "pointer-events-none fixed left-4 z-30 h-28 w-72 overflow-hidden sm:left-8",
        "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom,0px))+4rem)] lg:bottom-0 lg:left-72",
        !onHome && "lg:hidden" // desktop: maskot sidebar yang ngerayain
      )}
    >
      <div key={peek.id} className="mascot-peek absolute bottom-0 left-0">
        <Mascot className="h-20 w-20" mood="happy" bubble="right" greet={peek.line} interactive={false} />
      </div>
    </div>
  );
}
