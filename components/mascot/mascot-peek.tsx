"use client";

import { useEffect, useRef, useState } from "react";
import { isRoamEnabled } from "@/lib/roam";
import { cn } from "@/lib/utils";
import { MASCOT_EVENT, Mascot, PEP_LINES, type CheerDetail } from "./mascot";

const FIRST_STROLL_MS = 15_000;
const STROLL_EVERY_MS = 55_000;
const WALK_MS = 5200;
const STOP_MS = 5600;
const CAT_W = 76;

interface Stroll {
  id: number;
  x: number;
  dir: 1 | -1;
  walking: boolean;
  line?: string;
}

/**
 * Cemong di luar Beranda, nongkrong di atas nav bawah:
 * - nongol tiap transaksi kesimpen kalau maskot utama lagi gak keliatan
 * - sesekali jalan-jalan lewat, berhenti, nyemangatin, lalu pergi lagi.
 *   Gak muncul pas lagi ngetik / ada sheet kebuka, dan bisa dimatiin.
 */
export function MascotPeek({ onHome }: { onHome: boolean }) {
  const [peek, setPeek] = useState<{ id: number; line: string } | null>(null);
  const [stroll, setStroll] = useState<Stroll | null>(null);
  const strolling = useRef(false);

  useEffect(() => {
    let timer = 0;
    function onCheer(e: Event) {
      if (strolling.current) return; // yang lagi jalan udah ikut ngerayain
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

  useEffect(() => {
    const timers = new Set<number>();
    const wait = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    function canStroll() {
      const el = document.activeElement;
      return (
        isRoamEnabled() &&
        !document.hidden &&
        !window.matchMedia("(min-width: 1024px)").matches && // desktop: ada di sidebar
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        !document.querySelector('[role="dialog"]') &&
        !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
        !(onHome && window.scrollY < 140)
      );
    }

    function start() {
      if (!canStroll()) return wait(STROLL_EVERY_MS / 2, start);
      const w = window.innerWidth;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const from = dir === 1 ? -CAT_W : w;
      const to = dir === 1 ? w : -CAT_W;
      // Berhenti agak ke tengah biar gelembung omongannya gak kepotong
      const stop = w * (0.3 + Math.random() * 0.4) - CAT_W / 2;
      const base = { id: Date.now(), dir } as const;
      const line = PEP_LINES[Math.floor(Math.random() * PEP_LINES.length)];

      strolling.current = true;
      setStroll({ ...base, x: from, walking: true });
      wait(60, () => setStroll({ ...base, x: stop, walking: true }));
      wait(60 + WALK_MS, () => setStroll({ ...base, x: stop, walking: false, line }));
      wait(60 + WALK_MS + STOP_MS, () => setStroll({ ...base, x: to, walking: true }));
      wait(60 + WALK_MS * 2 + STOP_MS, () => {
        strolling.current = false;
        setStroll(null);
        wait(STROLL_EVERY_MS, start);
      });
    }

    wait(FIRST_STROLL_MS, start);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      strolling.current = false;
      setStroll(null);
    };
  }, [onHome]);

  const aboveNav = "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom,0px))+4.1rem)]";

  return (
    <>
      {stroll && (
        <div className={cn("pointer-events-none fixed inset-x-0 z-30 h-44 overflow-hidden lg:hidden", aboveNav)}>
          <div
            key={stroll.id}
            className="absolute bottom-0 left-0 will-change-transform"
            style={{
              transform: `translateX(${stroll.x}px)`,
              transition: stroll.walking ? `transform ${WALK_MS}ms linear` : undefined,
            }}
          >
            <Mascot
              className="pointer-events-auto h-[4.75rem] w-[4.75rem]"
              mood={stroll.line ? "determined" : "happy"}
              walking={stroll.walking}
              flip={stroll.dir === 1}
              greet={stroll.line}
              lines={PEP_LINES}
              listen
            />
          </div>
        </div>
      )}

      {peek && !stroll && (
        <div
          className={cn(
            "pointer-events-none fixed left-4 z-30 h-28 w-72 overflow-hidden sm:left-8 lg:bottom-0 lg:left-72",
            aboveNav,
            !onHome && "lg:hidden" // desktop: maskot sidebar yang ngerayain
          )}
        >
          <div key={peek.id} className="mascot-peek absolute bottom-0 left-0">
            <Mascot className="h-20 w-20" mood="starry" bubble="right" greet={peek.line} interactive={false} />
          </div>
        </div>
      )}
    </>
  );
}
