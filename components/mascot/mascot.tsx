"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getRoaming, subscribeRoaming } from "@/lib/roam";
import { useTheme } from "@/hooks/use-theme";
import type { ThemeId } from "@/lib/theme/themes";
import { cn } from "@/lib/utils";
import { Cat } from "./cat";

/**
 * "Cemong" — kucing belang tiga penjaga dompet. Tiap transaksi = satu ikan buat dia:
 * - idle: napas, kedip, kuping & buntut gerak, mata ngikutin jari/kursor,
 *   sesekali beraksi sendiri (joget, ngulet, bersin, guling, garuk kuping)
 * - tap tergantung titiknya: hidung = bersin, perut = kegelian, kepala = manja,
 *   buntut = kaget. Tap beruntun = pusing. Tekan-tahan = dielus.
 * - `cheerMascot()` → makan ikan lalu pesta tiap transaksi kesimpen
 * - `fullness` → pipinya makin gembul tiap kali nyatet hari itu
 *
 * Ringan: gerakan yang nonstop cuma transform di elemen HTML (dikerjain
 * GPU). Bagian dalam SVG cuma gerak sebentar-sebentar, karena animasi di
 * dalam SVG bikin browser gambar ulang tiap frame.
 */

export type MascotMood =
  | "happy"
  | "calm"
  | "hungry"
  | "worried"
  | "sleepy"
  | "party"
  | "eat"
  | "love"
  | "dizzy"
  | "laugh"
  | "surprised"
  | "wink"
  | "starry"
  | "determined"
  | "shy";

export const MASCOT_EVENT = "mt-mascot";
export interface CheerDetail {
  mood?: MascotMood;
  line?: string;
}

export function cheerMascot(detail: CheerDetail = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CheerDetail>(MASCOT_EVENT, { detail }));
}

const DEFAULT_LINES: Record<MascotMood, string[]> = {
  happy: ["Dompet aman, pipi gembul!", "Mantap, tetap konsisten ya!", "Nyam... ikannya enak."],
  calm: ["Meong! Ada yang mau dicatat?", "Jajan kecil juga dicatat ya.", "Coba elus aku, tekan yang lama!"],
  hungry: ["Meooong... laper. Catat satu yuk!", "Satu catatan = satu ikan buatku.", "Cuma 3 detik kok, janji!"],
  worried: ["Waduh, pengeluaran lagi ngebut...", "Pelan-pelan jajannya ya.", "Gapapa, yang penting tetap dicatat!"],
  sleepy: ["Hoaam... udah malem nih.", "Makasih udah nyatet. Bobo yuk.", "Zzz... eh, aku bangun kok."],
  party: ["Yeay, kecatet!", "Nyam! Satu ikan lagi.", "Rapi banget catatannya!", "Pipiku makin gembul!"],
  eat: ["Nyam nyam nyam..."],
  love: ["Purrr... enak dielus...", "Lagi dong!", "Aku sayang kamu!"],
  dizzy: ["Pusiiing... udahan dong!", "Dunia muter-muter..."],
  laugh: ["Hihihi geli!", "Ahaha ampun, perutku!", "Udah udah, geli tau!"],
  surprised: ["Eh! Buntutku!", "Meong?! Kaget aku!", "Hah, siapa itu?"],
  wink: ["Rahasia kita berdua ya.", "Kamu keren hari ini.", "Sip, serahin ke aku!"],
  starry: ["Waaah, keren banget!", "Kamu juaranya!", "Bangga banget sama kamu!"],
  determined: ["Ayo, kita bisa!", "Semangat! Dikit lagi!", "Fokus ke target kita!"],
  shy: ["Ih, jadi malu...", "Hehe, makasih ya.", "Kamu baik banget deh."],
};

const SNEEZE_LINES = ["Ha... hachiii!", "Hidungku jangan dipencet!", "Boop! Hehe."];

/** Penyemangat umum — dipakai pas Cemong jalan-jalan & ngoceh sendiri. */
export const PEP_LINES = [
  "Semangat! Kamu udah sejauh ini.",
  "Pelan-pelan asal konsisten ya.",
  "Capek? Istirahat dulu, aku temenin.",
  "Nabung dikit tetap nabung lho!",
  "Kamu hebat, jangan lupa minum!",
  "Satu langkah kecil tiap hari.",
  "Dompet rapi, hati tenang.",
  "Aku percaya sama kamu!",
];

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

type Reaction = "jump" | "spin" | "squish" | "wave" | "shake" | "scratch" | "nibble"
  | "dance" | "stretch" | "roll" | "sneeze" | "cheer" | "tickle" | null;
type Move = Exclude<Reaction, null>;

const MOVE_MS: Record<Move, number> = {
  jump: 720, spin: 720, squish: 440, wave: 1220, shake: 540, scratch: 1070, nibble: 1220,
  dance: 2400, stretch: 1500, roll: 1300, sneeze: 1200, cheer: 1700, tickle: 900,
};

/** Aksi spontan pas idle: [gerakan, ekspresi sesaat, celetukan]. */
type IdleAct = [Move, MascotMood?, string?];
const IDLE_ACTS: IdleAct[] = [
  ["dance", "laugh", "Dangdut dulu, maaang!"],
  ["dance", "happy"],
  ["stretch", "sleepy", "Nguleeet dulu..."],
  ["roll", "laugh", "Guling-guling!"],
  ["sneeze", "surprised", "Hachiii!"],
  ["cheer", "determined", "Semangat, kamu bisa!"],
  ["wave", "wink", "Psst... semangat ya!"],
  ["jump", "starry"],
  ["scratch"],
  ["nibble"],
  ["squish", "shy"],
];
const SLEEPY_ACTS: IdleAct[] = [["stretch", "sleepy", "Hoaaam..."], ["scratch"], ["squish"]];
const FIDGETS = [["blink", 220], ["blink", 220], ["tail", 2200], ["ears", 700], ["sniff", 800]] as const;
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
  /** 0–3: seberapa gembul pipinya (jumlah catatan hari ini) */
  fullness?: number;
  /** Ini "rumah"-nya Cemong: ngilang selama dia jalan-jalan */
  home?: boolean;
  /** Lagi jalan: badan goyang kiri-kanan */
  walking?: boolean;
  /** Hadap sebaliknya (gambarnya aja, omongan tetap kebaca) */
  flip?: boolean;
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
  fullness = 0,
  home = false,
  walking = false,
  flip = false,
}: MascotProps) {
  const { theme: activeTheme } = useTheme();
  const theme = themeOverride ?? activeTheme;
  const away = useSyncExternalStore(subscribeRoaming, getRoaming, () => false) && home;
  const rootRef = useRef<HTMLDivElement>(null);
  const [reaction, setReaction] = useState<Reaction>(null);
  const [tempMood, setTempMood] = useState<MascotMood | null>(null);
  const [speech, setSpeech] = useState<string | null>(greet ?? null);
  // Sapaan ganti (misal pas berhenti jalan) → derived state saat render.
  const [prevGreet, setPrevGreet] = useState(greet);
  if (greet !== prevGreet) {
    setPrevGreet(greet);
    setSpeech(greet ?? null);
  }
  const [particles, setParticles] = useState<Particle[]>([]);
  const timers = useRef(new Set<number>());
  const taps = useRef<number[]>([]);
  const lineIdx = useRef(0);
  const moodTimer = useRef(0);
  const petTimer = useRef(0);
  const petted = useRef(false);
  /** Lagi ngobrol/diajak main → aksi spontan nunggu giliran */
  const busy = useRef(false);
  useEffect(() => {
    busy.current = walking || speech !== null || tempMood !== null;
  });

  const effectiveMood = tempMood ?? mood;

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  /** Mood sementara; panggilan baru ngebatalin yang lama biar gak balapan. */
  const flashMood = useCallback((m: MascotMood, ms: number, then?: () => void) => {
    window.clearTimeout(moodTimer.current);
    setTempMood(m);
    moodTimer.current = window.setTimeout(() => (then ? then() : setTempMood(null)), ms);
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(moodTimer.current);
      window.clearInterval(petTimer.current);
    };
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
    (r: Move, ms = MOVE_MS[r]) => {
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
      const { mood: m = "party", line } = (e as CustomEvent<CheerDetail>).detail ?? {};
      const text = line ?? pick(DEFAULT_LINES[m]);
      if (m !== "party") {
        flashMood(m, 2400);
        react(m === "worried" ? "shake" : m === "starry" ? "dance" : "jump");
        say(text, 2600);
        return;
      }
      // Ikan jatuh → nyam → pesta
      flashMood("eat", 950, () => {
        flashMood(pick<MascotMood>(["party", "starry", "laugh"]), 2600);
        react(pick<Move>(["jump", "dance", "cheer"]));
        burst("coin", 5);
        say(text, 3000);
      });
    }
    window.addEventListener(MASCOT_EVENT, onCheer);
    return () => window.removeEventListener(MASCOT_EVENT, onCheer);
  }, [listen, react, burst, say, flashMood]);

  // Hemat baterai: animasi CSS di-pause pas maskot di luar layar. Selama
  // keliatan, sesekali dia gerak sendiri biar gak kayak gambar diem.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      el.toggleAttribute("data-paused", !visible);
    });
    io.observe(el);

    let actId = 0;
    let fidgetId = 0;
    if (track && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const awake = () => visible && !document.hidden;
      const act = () => {
        actId = window.setTimeout(() => {
          if (awake() && !busy.current) {
            const [move, face, line] = pick(mood === "sleepy" ? SLEEPY_ACTS : IDLE_ACTS);
            react(move);
            if (face) flashMood(face, MOVE_MS[move] + 300);
            // Sesekali aja ngomongnya, biar gak bawel
            if (line && Math.random() < 0.45) say(line, 2400);
          }
          act();
        }, 7000 + Math.random() * 6000);
      };
      // Kedip dkk: atribut sesaat langsung ke DOM, tanpa render React.
      const fidget = () => {
        fidgetId = window.setTimeout(() => {
          const [name, ms] = pick([...FIDGETS]);
          if (awake()) el.setAttribute("data-fidget", name);
          fidgetId = window.setTimeout(() => {
            el.removeAttribute("data-fidget");
            fidget();
          }, ms);
        }, 1600 + Math.random() * 2200);
      };
      act();
      fidget();
    }
    return () => {
      io.disconnect();
      window.clearTimeout(actId);
      window.clearTimeout(fidgetId);
    };
  }, [track, react, mood, flashMood, say]);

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
      el.style.setProperty("--lean", `${((dx / dist) * 4 * k).toFixed(2)}deg`);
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

  // Tekan-tahan = dielus: merem keenakan + hati, selama ditahan
  function startPet() {
    petted.current = false;
    window.clearInterval(petTimer.current);
    petTimer.current = window.setInterval(() => {
      if (!petted.current) {
        petted.current = true;
        navigator.vibrate?.(12);
        say(pick(DEFAULT_LINES.love), 2400);
      }
      flashMood("love", 1100);
      burst("heart", 2);
    }, 480);
  }
  function stopPet() {
    window.clearInterval(petTimer.current);
  }

  function handleTap(e: React.MouseEvent<HTMLElement>) {
    if (petted.current) {
      petted.current = false; // klik sisa dari elusan, bukan tap
      return;
    }
    const now = e.timeStamp;
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    navigator.vibrate?.(8);

    if (taps.current.length >= 6) {
      taps.current = [];
      flashMood("dizzy", 2400);
      react("spin", 720);
      say(pick(DEFAULT_LINES.dizzy), 2400);
      return;
    }

    // detail 0 = dari keyboard, gak ada titik tap-nya
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.detail ? (e.clientX - r.left) / r.width : 0.5;
    const y = e.detail ? (e.clientY - r.top) / r.height : 0.1;
    const tailSide = flip ? x < 0.16 : x > 0.84;

    if (tailSide && y > 0.5) return play("jump", "surprised", "spark");
    if (Math.abs(x - 0.5) < 0.13 && y > 0.46 && y < 0.62) {
      return play("sneeze", "surprised", "spark", pick(SNEEZE_LINES));
    }
    if (y > 0.64) return play("tickle", "laugh", "heart");

    // Kepala: manja + ngobrol (kalimat kontekstual duluan)
    const pool = [...(lines ?? []), ...DEFAULT_LINES[mood], ...PEP_LINES];
    const text = pool[lineIdx.current % pool.length];
    lineIdx.current += 1;
    const faces: MascotMood[] = mood === "worried" ? ["determined", "shy"] : ["wink", "shy", "starry", "determined", "happy"];
    play(pick<Move>(["jump", "spin", "wave", "cheer", "dance"]), pick(faces), "heart", text);
  }

  function play(move: Move, face: MascotMood, particle: Particle["kind"], text = pick(DEFAULT_LINES[face])) {
    react(move);
    flashMood(face, Math.max(1600, MOVE_MS[move] + 200));
    burst(particle, 3);
    say(text);
  }

  const Tag = interactive ? "button" : "div";

  return (
    <div
      ref={rootRef}
      data-mood={effectiveMood}
      className={cn(
        "mascot relative select-none transition-opacity duration-300",
        away && "invisible opacity-0",
        !interactive && !track && "is-still",
        reaction && `is-${reaction}`,
        walking && "is-walking",
        className
      )}
    >
      <Tag
        {...(interactive
          ? { type: "button" as const,
              onClick: handleTap,
              onPointerDown: startPet,
              onPointerUp: stopPet,
              onPointerLeave: stopPet,
              onPointerCancel: stopPet,
              onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
              "aria-label": "Cemong si kucing — tap buat ngobrol, tekan lama buat ngelus",
            }
          : { "aria-hidden": true })}
        className={cn(
          "relative block h-full w-full touch-manipulation outline-none",
          interactive && "cursor-pointer focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        <span className="m-shadow" />
        <span className="m-stage">
          <span className={cn("block h-full w-full", flip && "-scale-x-100")}>
            <Cat mood={effectiveMood} theme={theme} fullness={fullness} />
          </span>
        </span>
        {effectiveMood === "sleepy" && (
          <>
            <span className="m-zzz">z</span>
            <span className="m-zzz m-zzz-2">z</span>
          </>
        )}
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
        <circle cx="7" cy="7" r="6" fill="var(--mascot-coin)" stroke="var(--mascot-ink)" strokeWidth="1.4" />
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
