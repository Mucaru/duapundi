"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeId } from "@/lib/theme/themes";
import { cn } from "@/lib/utils";

/**
 * "Koin" — maskot app. Koin bulet bergaya stiker yang:
 * - idle: napas (bobbing), kedip, mata ngikutin kursor/jari
 * - tap: reaksi acak (loncat/muter/gepeng/dadah) + gelembung omongan + partikel
 * - tap beruntun: pusing
 * - mood ngikutin kondisi keuangan (dihitung di parent)
 * - dengerin event global `cheerMascot()` → pesta tiap transaksi kesimpen
 * Semua warna dari CSS var (--mascot-*), jadi otomatis ikut tema.
 */

export type MascotMood = "happy" | "calm" | "worried" | "sleepy" | "party" | "dizzy";

const MASCOT_EVENT = "mt-mascot";

export function cheerMascot(detail: { mood?: MascotMood; line?: string } = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(MASCOT_EVENT, { detail }));
}

const DEFAULT_LINES: Record<MascotMood, string[]> = {
  happy: ["Dompet aman, hati tenang!", "Mantap, tetap konsisten ya!", "Aku seneng liat angkanya hijau."],
  calm: ["Halo! Udah nyatet hari ini?", "Catat yang kecil-kecil juga ya.", "Tap + di bawah buat nyatet."],
  worried: ["Waduh, pengeluaran lagi ngebut...", "Pelan-pelan jajannya ya 🥲", "Cek budget yuk, ada yang mepet."],
  sleepy: ["Hoaam... udah malem nih.", "Catat dulu, abis itu bobo.", "Zzz... eh, aku bangun kok."],
  party: ["Yeay, kecatet!", "Satu lagi beres!", "Rapi banget catatannya!"],
  dizzy: ["Pusiiing... udahan tap-nya 😵", "Dunia muter-muter..."],
};

type Reaction = "jump" | "spin" | "squish" | "wave" | "shake" | null;
interface Particle {
  id: number;
  dx: number;
  kind: "heart" | "coin" | "spark";
  left: number;
}

interface MascotProps {
  mood?: MascotMood;
  className?: string;
  interactive?: boolean;
  /** Kalimat tambahan (kontekstual) yang diselipin di gelembung omongan */
  lines?: string[];
  bubble?: "top" | "left" | "right";
  /** Dengerin cheerMascot() global */
  listen?: boolean;
  /** Mata ngikutin pointer */
  track?: boolean;
  /** Paksa tema tertentu (buat preview di theme picker) */
  themeOverride?: ThemeId;
  /** Langsung nyapa pas muncul */
  greet?: string;
}

let particleSeq = 0;

export function Mascot({
  mood = "calm",
  className,
  interactive = true,
  lines,
  bubble = "top",
  listen = false,
  track = true,
  themeOverride,
  greet,
}: MascotProps) {
  const { theme: activeTheme } = useTheme();
  const theme = themeOverride ?? activeTheme;
  const rootRef = useRef<HTMLDivElement>(null);
  const [reaction, setReaction] = useState<Reaction>(null);
  const [tempMood, setTempMood] = useState<MascotMood | null>(null);
  const [speech, setSpeech] = useState<string | null>(greet ?? null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const timers = useRef<number[]>([]);
  const taps = useRef<number[]>([]);
  const lineIdx = useRef(0);

  const effectiveMood = tempMood ?? mood;

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, []);

  // Sapaan awal hilang sendiri
  useEffect(() => {
    if (!greet) return;
    const id = window.setTimeout(() => setSpeech(null), 4200);
    return () => window.clearTimeout(id);
  }, [greet]);

  const say = useCallback(
    (text: string, ms = 2800) => {
      setSpeech(text);
      const stamp = text;
      later(() => setSpeech((cur) => (cur === stamp ? null : cur)), ms);
    },
    [later]
  );

  const burst = useCallback(
    (kind: Particle["kind"], n = 3) => {
      const batch: Particle[] = Array.from({ length: n }, (_, i) => ({
        id: ++particleSeq,
        kind,
        dx: (i - (n - 1) / 2) * 16 + (Math.random() * 8 - 4),
        left: 50 + (i - (n - 1) / 2) * 10,
      }));
      setParticles((p) => [...p, ...batch]);
      later(() => setParticles((p) => p.filter((x) => !batch.includes(x))), 1000);
    },
    [later]
  );

  const react = useCallback(
    (r: Exclude<Reaction, null>, ms = 720) => {
      setReaction(null);
      // frame berikutnya biar animasi yang sama bisa diulang
      requestAnimationFrame(() => setReaction(r));
      later(() => setReaction((cur) => (cur === r ? null : cur)), ms);
    },
    [later]
  );

  // Event global: transaksi kesimpen dsb.
  useEffect(() => {
    if (!listen) return;
    function onCheer(e: Event) {
      const detail = (e as CustomEvent<{ mood?: MascotMood; line?: string }>).detail ?? {};
      const m = detail.mood ?? "party";
      setTempMood(m);
      react(m === "worried" ? "shake" : "jump", 760);
      if (m !== "worried") burst("coin", 4);
      const pool = DEFAULT_LINES[m];
      say(detail.line ?? pool[Math.floor(Math.random() * pool.length)], 2600);
      later(() => setTempMood(null), 2400);
    }
    window.addEventListener(MASCOT_EVENT, onCheer);
    return () => window.removeEventListener(MASCOT_EVENT, onCheer);
  }, [listen, react, burst, say, later]);

  // Mata ngikutin pointer — ditulis langsung ke CSS var (tanpa re-render)
  useEffect(() => {
    if (!track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    function apply() {
      raf = 0;
      const el = rootRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, dist / 220);
      el.style.setProperty("--ex", `${((dx / dist) * 3.2 * k).toFixed(2)}px`);
      el.style.setProperty("--ey", `${((dy / dist) * 2.6 * k).toFixed(2)}px`);
    }
    function onMove(e: PointerEvent) {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [track]);

  function handleTap() {
    if (!interactive) return;
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    navigator.vibrate?.(8);

    if (taps.current.length >= 6) {
      taps.current = [];
      setTempMood("dizzy");
      react("spin", 720);
      say(DEFAULT_LINES.dizzy[Math.floor(Math.random() * 2)], 2400);
      later(() => setTempMood(null), 2400);
      return;
    }

    const options: Exclude<Reaction, null>[] = ["jump", "spin", "squish", "wave"];
    react(options[Math.floor(Math.random() * options.length)]);
    burst(effectiveMood === "worried" ? "spark" : "heart", 3);

    const pool = [...(lines ?? []), ...DEFAULT_LINES[mood]];
    const text = pool[lineIdx.current % pool.length];
    lineIdx.current += 1;
    say(text);
  }

  const Tag = interactive ? "button" : "div";

  return (
    <div
      ref={rootRef}
      data-mood={effectiveMood}
      className={cn(
        "mascot relative select-none",
        !interactive && !track && "is-still",
        reaction && `is-${reaction}`,
        className
      )}
    >
      <Tag
        {...(interactive
          ? { type: "button" as const, onClick: handleTap, "aria-label": "Koin si maskot — tap buat ngobrol" }
          : { "aria-hidden": true })}
        className={cn(
          "block h-full w-full touch-manipulation outline-none",
          interactive && "cursor-pointer focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        <MascotSvg mood={effectiveMood} theme={theme} />
      </Tag>

      {/* Partikel */}
      <div className="pointer-events-none absolute inset-x-0 top-[18%]" aria-hidden="true">
        {particles.map((p) => (
          <span
            key={p.id}
            className="m-particle absolute"
            style={{ left: `${p.left}%`, ["--dx" as string]: `${p.dx}px` }}
          >
            <ParticleShape kind={p.kind} />
          </span>
        ))}
      </div>

      {/* Gelembung omongan */}
      <div aria-live="polite" className="pointer-events-none">
        {speech && (
          <div
            key={speech}
            className={cn(
              "mascot-bubble absolute z-20 w-max max-w-[11.5rem] rounded-2xl border border-border bg-surface px-3 py-2 text-left text-xs font-semibold leading-snug text-ink shadow-lift",
              bubble === "top" && "bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2",
              bubble === "left" && "right-[calc(100%-4px)] top-[8%]",
              bubble === "right" && "left-[calc(100%-4px)] top-[8%]"
            )}
          >
            {speech}
            <span
              className={cn(
                "absolute h-2.5 w-2.5 rotate-45 border-border bg-surface",
                bubble === "top" && "-bottom-[6px] left-1/2 -ml-[5px] border-b border-r",
                bubble === "left" && "-right-[6px] top-3 border-r border-t",
                bubble === "right" && "-left-[6px] top-3 border-b border-l"
              )}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ParticleShape({ kind }: { kind: Particle["kind"] }) {
  if (kind === "coin") {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14">
        <circle cx="7" cy="7" r="6" fill="var(--mascot-body)" stroke="var(--mascot-ink)" strokeWidth="1.4" />
        <path d="M7 4v6" stroke="var(--mascot-ink)" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "spark") {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12">
        <path d="M6 0l1.4 4.6L12 6l-4.6 1.4L6 12l-1.4-4.6L0 6l4.6-1.4z" fill="var(--accent-warm)" />
      </svg>
    );
  }
  return (
    <svg width="14" height="13" viewBox="0 0 14 13">
      <path
        d="M7 12.2S.8 8.4.8 4.3A3.3 3.3 0 0 1 7 2.6a3.3 3.3 0 0 1 6.2 1.7C13.2 8.4 7 12.2 7 12.2z"
        fill="var(--mascot-cheek)"
        stroke="var(--mascot-ink)"
        strokeWidth="1.1"
      />
    </svg>
  );
}

const INK = "var(--mascot-ink)";
const SW = 2.6;

function MascotSvg({ mood, theme }: { mood: MascotMood; theme: ThemeId }) {
  return (
    <svg viewBox="0 0 120 124" className="h-full w-full" role="img" aria-hidden="true">
      {/* bayangan */}
      <ellipse className="m-shadow" cx="60" cy="116" rx="26" ry="4.5" fill={INK} opacity="0.2" />

      <g className="m-body">
        <g className="m-flip">
          {/* kaki */}
          <ellipse cx="48" cy="106" rx="8" ry="5" fill="var(--mascot-shade)" stroke={INK} strokeWidth={SW} />
          <ellipse cx="72" cy="106" rx="8" ry="5" fill="var(--mascot-shade)" stroke={INK} strokeWidth={SW} />

          {/* tangan */}
          <g className="m-arm-l">
            <ellipse cx="22" cy="74" rx="7" ry="10" transform="rotate(20 22 74)" fill="var(--mascot-body)" stroke={INK} strokeWidth={SW} />
          </g>
          <g className="m-arm-r">
            <ellipse cx="98" cy="74" rx="7" ry="10" transform="rotate(-20 98 74)" fill="var(--mascot-body)" stroke={INK} strokeWidth={SW} />
          </g>

          {/* badan koin */}
          <circle cx="60" cy="68" r="37" fill="var(--mascot-body)" stroke={INK} strokeWidth={SW} />
          <path d="M24.5 74 A36 36 0 0 0 95.5 74 A38 30 0 0 1 24.5 74Z" fill="var(--mascot-shade)" opacity="0.75" />
          <circle cx="60" cy="68" r="30" fill="none" stroke="var(--mascot-rim)" strokeWidth="2.4" strokeDasharray="3 5" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="45" cy="46" rx="8" ry="4.5" transform="rotate(-30 45 46)" fill="#fff" opacity="0.55" />

          <Face mood={mood} />
          <Accessory theme={theme} />
        </g>
      </g>

      {mood === "sleepy" && (
        <g fill={INK} fontFamily="var(--font-jakarta), sans-serif" fontWeight="800">
          <text className="m-zzz" x="92" y="36" fontSize="11">z</text>
          <text className="m-zzz m-zzz-2" x="98" y="28" fontSize="8">z</text>
        </g>
      )}
    </svg>
  );
}

function Face({ mood }: { mood: MascotMood }) {
  // Pipi
  const cheeks = (
    <>
      <ellipse cx="40" cy="76" rx="6" ry="3.6" fill="var(--mascot-cheek)" opacity="0.75" />
      <ellipse cx="80" cy="76" rx="6" ry="3.6" fill="var(--mascot-cheek)" opacity="0.75" />
    </>
  );

  let eyes: React.ReactNode;
  if (mood === "sleepy") {
    eyes = (
      <g stroke={INK} strokeWidth={SW} strokeLinecap="round" fill="none">
        <path d="M42 66 Q47 70 52 66" />
        <path d="M68 66 Q73 70 78 66" />
      </g>
    );
  } else if (mood === "party") {
    eyes = (
      <g stroke={INK} strokeWidth={SW + 0.4} strokeLinecap="round" fill="none">
        <path d="M42 67 Q47 60 52 67" />
        <path d="M68 67 Q73 60 78 67" />
      </g>
    );
  } else if (mood === "dizzy") {
    eyes = (
      <g stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M47 64 m-4 0 a4 4 0 1 0 4 -4 a2.4 2.4 0 1 0 2 2" />
        <path d="M73 64 m-4 0 a4 4 0 1 0 4 -4 a2.4 2.4 0 1 0 2 2" />
      </g>
    );
  } else {
    eyes = (
      <g className="m-look" style={{ transform: "translate(var(--ex, 0px), var(--ey, 0px))", transition: "transform 160ms ease-out" }}>
        <g className="m-eye">
          <ellipse cx="47" cy="64" rx="4.6" ry="6" fill={INK} />
          <circle cx="48.6" cy="61.6" r="1.7" fill="#fff" />
        </g>
        <g className="m-eye m-eye-r">
          <ellipse cx="73" cy="64" rx="4.6" ry="6" fill={INK} />
          <circle cx="74.6" cy="61.6" r="1.7" fill="#fff" />
        </g>
      </g>
    );
  }

  let mouth: React.ReactNode;
  switch (mood) {
    case "happy":
    case "party":
      mouth = (
        <g>
          <path d="M50 77 Q60 90 70 77 Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M55 83.5 Q60 80 65 83.5 Q60 87 55 83.5Z" fill="var(--mascot-cheek)" />
        </g>
      );
      break;
    case "worried":
      mouth = <path d="M51 82 Q55.5 77 60 81 Q64.5 85 69 80" fill="none" stroke={INK} strokeWidth={SW} strokeLinecap="round" />;
      break;
    case "sleepy":
      mouth = <ellipse cx="60" cy="80" rx="3" ry="2.4" fill={INK} />;
      break;
    case "dizzy":
      mouth = <ellipse cx="60" cy="81" rx="4" ry="5" fill={INK} />;
      break;
    default:
      mouth = <path d="M53 78 Q60 84 67 78" fill="none" stroke={INK} strokeWidth={SW} strokeLinecap="round" />;
  }

  return (
    <g>
      {mood === "worried" && (
        <g stroke={INK} strokeWidth="2.2" strokeLinecap="round">
          <path d="M41 55 L51 52.5" />
          <path d="M79 55 L69 52.5" />
          <path d="M88 52 q3 5 0 7 q-3 -2 0 -7z" fill="#8fd0f0" strokeWidth="1.4" />
        </g>
      )}
      {eyes}
      {cheeks}
      {mouth}
    </g>
  );
}

function Accessory({ theme }: { theme: ThemeId }) {
  switch (theme) {
    case "malam":
      // topi tidur
      return (
        <g className="m-acc">
          <path d="M33 44 Q44 20 74 24 Q92 26 100 44 Q86 40 74 40 Q52 38 33 44Z" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M74 24 Q96 18 104 34" fill="none" stroke={INK} strokeWidth={SW} strokeLinecap="round" />
          <path d="M74 24 Q96 18 104 34 L96 40 Q88 26 74 24Z" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <circle cx="104" cy="37" r="5" fill="var(--mascot-acc-2)" stroke={INK} strokeWidth={SW} />
          <path d="M50 32 l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1z" fill="var(--mascot-acc-2)" />
          <path d="M66 29 l.8 1.8 1.8.8 -1.8.8 -.8 1.8 -.8 -1.8 -1.8 -.8 1.8 -.8z" fill="var(--mascot-acc-2)" />
        </g>
      );
    case "glass":
      // kubus es mungil + kilau
      return (
        <g className="m-acc">
          <rect x="49" y="17" width="22" height="18" rx="5" transform="rotate(-10 60 26)" fill="var(--mascot-acc)" fillOpacity="0.75" stroke={INK} strokeWidth={SW} />
          <path d="M54 22 L60 21" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" transform="rotate(-10 60 26)" />
          <path d="M88 24 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#fff" stroke={INK} strokeWidth="1.2" />
          <path d="M28 34 l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1z" fill="#fff" stroke={INK} strokeWidth="1" />
        </g>
      );
    case "pink":
      // pita
      return (
        <g className="m-acc">
          <path d="M78 36 L64 26 Q60 38 66 44Z" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M78 36 L94 30 Q96 44 88 47Z" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <circle cx="78" cy="37" r="5" fill="var(--mascot-acc-2)" stroke={INK} strokeWidth={SW} />
        </g>
      );
    case "natal":
      // topi santa
      return (
        <g className="m-acc">
          <path d="M34 42 Q46 12 78 18 Q96 22 102 40 L94 44 Q88 30 76 30 Q58 30 46 44Z" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M30 44 Q60 30 90 42 L88 50 Q60 38 32 52Z" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <circle cx="102" cy="42" r="6" fill="#fff" stroke={INK} strokeWidth={SW} />
        </g>
      );
    case "summer":
      // kacamata hitam nangkring di jidat
      return (
        <g className="m-acc">
          <path d="M33 44 Q60 36 87 44" fill="none" stroke={INK} strokeWidth={SW} strokeLinecap="round" />
          <rect x="36" y="38" width="20" height="12" rx="5" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} />
          <rect x="64" y="38" width="20" height="12" rx="5" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} />
          <path d="M40 42 l5 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <path d="M68 42 l5 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <circle cx="40" cy="31" r="5" fill="var(--mascot-acc-2)" stroke={INK} strokeWidth="1.8" />
          <circle cx="40" cy="31" r="1.8" fill="#ffd166" />
        </g>
      );
    default:
      // kecambah — "uang yang tumbuh"
      return (
        <g className="m-acc">
          <path d="M60 32 Q59 24 61 16" fill="none" stroke={INK} strokeWidth={SW} strokeLinecap="round" />
          <path d="M61 20 Q48 20 44 9 Q57 8 61 20Z" fill="var(--mascot-acc)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M61 18 Q72 16 78 6 Q64 4 61 18Z" fill="var(--mascot-acc-2)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        </g>
      );
  }
}
