import { memo } from "react";
import type { ThemeId } from "@/lib/theme/themes";
import type { MascotMood } from "./mascot";

/**
 * Gambar "Cemong" si kucing belang tiga — SVG murni, tanpa state. Semua gerakan ada di
 * globals.css (kelas m-*), semua warna dari CSS var (--mascot-*).
 */

const INK = "var(--mascot-ink)";
const BODY = "var(--mascot-body)";
const SHADE = "var(--mascot-shade)";
const PATCH = "var(--mascot-patch)";
const CREAM = "var(--mascot-rim)";
const BLUSH = "var(--mascot-cheek)";
const SW = 2.6;

const BODY_PATH =
  "M60 31 C80 31 91 43 93 60 C95 72 101 80 99 91 C97 103 82 108 60 108 C38 108 23 103 21 91 C19 80 25 72 27 60 C29 43 40 31 60 31Z";

/** Pipi: grup luar = seberapa gembul (makin banyak nyatet), dalam = ngunyah. */
function Cheek({ side, puff, fill }: { side: "l" | "r"; puff: number; fill: string }) {
  return (
    <g className="m-puff" style={{ transform: `scale(${puff})` }}>
      <circle className={`m-cheek m-cheek-${side}`} cx={side === "l" ? 33 : 87} cy="75" r="11" fill={fill} />
    </g>
  );
}

export const Cat = memo(function Cat({ mood, theme, fullness }: { mood: MascotMood; theme: ThemeId; fullness: number }) {
  const blush = mood === "shy" || mood === "love" || mood === "laugh";
  const puff = 1 + Math.min(3, Math.max(0, fullness)) * 0.09;

  return (
    <svg viewBox="0 0 120 124" className="h-full w-full" aria-hidden="true">
      <g>
        <g className="m-lean">
          <g>
            {/* buntut panjang, ujungnya item */}
            <g className="m-tail" fill="none" strokeLinecap="round">
              <path d="M91 101 C109 103 114 90 108 80 C105 74 109 67 114 67" stroke={INK} strokeWidth="13" />
              <path d="M91 101 C109 103 114 90 108 80 C105 74 109 67 114 67" stroke={SHADE} strokeWidth="8" />
              <path d="M107.6 77 C106 72 109.5 67 114 67" stroke={PATCH} strokeWidth="8" />
            </g>
            <ellipse cx="45" cy="107" rx="9" ry="5" fill={BODY} stroke={INK} strokeWidth={SW} />
            <ellipse cx="75" cy="107" rx="9" ry="5" fill={BODY} stroke={INK} strokeWidth={SW} />

            {/* kuping */}
            <g className="m-ear-l">
              <path d="M28 54 L29 23 Q30 18 35 21 L56 36Z" fill={SHADE} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
              <path d="M33.5 43 L33.8 28.5 L44.5 36Z" fill={BLUSH} stroke={BLUSH} strokeWidth="2" strokeLinejoin="round" />
            </g>
            <g className="m-ear-r">
              <path d="M92 54 L91 23 Q90 18 85 21 L64 36Z" fill={PATCH} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
              <path d="M86.5 43 L86.2 28.5 L75.5 36Z" fill={BLUSH} stroke={BLUSH} strokeWidth="2" strokeLinejoin="round" />
            </g>

            {/* Outline badan + pipi digambar duluan biar siluetnya nyatu */}
            <g stroke={INK} strokeWidth={SW * 2} strokeLinejoin="round">
              <path d={BODY_PATH} fill={INK} />
              <Cheek side="l" puff={puff} fill={INK} />
              <Cheek side="r" puff={puff} fill={INK} />
            </g>
            <path d={BODY_PATH} fill={BODY} />
            {/* belang — sisi luarnya persis ngikutin garis badan */}
            <path d="M27 60 C29 43 40 31 60 31 Q59 45 48 48 Q35 50 27 60Z" fill={SHADE} />
            <path d="M93 60 C91 43 80 31 60 31 Q63 45 73 48 Q86 50 93 60Z" fill={PATCH} />
            <ellipse cx="60" cy="96" rx="25" ry="11.5" fill={CREAM} />
            <Cheek side="l" puff={puff} fill={BODY} />
            <Cheek side="r" puff={puff} fill={BODY} />
            <ellipse cx="34" cy="72" rx={blush ? 7.4 : 5.4} ry={blush ? 4.8 : 3.4} fill={BLUSH} opacity={blush ? 1 : 0.8} />
            <ellipse cx="86" cy="72" rx={blush ? 7.4 : 5.4} ry={blush ? 4.8 : 3.4} fill={BLUSH} opacity={blush ? 1 : 0.8} />

            <Face mood={mood} />
            <HeldItem mood={mood} />

            {/* tangan mungil */}
            <g className="m-arm-l">
              <ellipse cx="48" cy="91" rx="6" ry="5" fill={BODY} stroke={INK} strokeWidth={SW} />
            </g>
            <g className="m-arm-r">
              <ellipse cx="72" cy="91" rx="6" ry="5" fill={BODY} stroke={INK} strokeWidth={SW} />
            </g>

            <Accessory theme={theme} />
          </g>
        </g>
      </g>

      {mood === "eat" && (
        <g className="m-food-drop">
          <Fish x={60} y={70} />
        </g>
      )}

    </svg>
  );
});

function Fish({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-12) scale(1.35)`} stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M6 0 L14 -6 Q12 0 14 6Z" fill="var(--mascot-fish)" />
      <path d="M-11 0 Q-3 -9 8 0 Q-3 9 -11 0Z" fill="var(--mascot-fish)" />
      <circle cx="-5.4" cy="-1" r="1.2" fill={INK} stroke="none" />
      <path d="M0 -3 Q2 0 0 3" fill="none" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  );
}

function HeldItem({ mood }: { mood: MascotMood }) {
  if (mood === "happy" || mood === "party" || mood === "starry" || mood === "wink") {
    return (
      <g>
        <circle cx="60" cy="91" r="8.6" fill="var(--mascot-coin)" stroke={INK} strokeWidth="2.2" />
        <path d="M60 87.4v7.2" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </g>
    );
  }
  if (mood === "calm") return <Fish x={59} y={90} />;
  if (mood === "determined") {
    // bendera semangat
    return (
      <g className="m-flag" stroke={INK} strokeLinejoin="round" strokeLinecap="round">
        <path d="M78 94 L88 50" strokeWidth="2.6" />
        <path d="M88 50 L112 53 L104 60 L109 68 L84.5 66Z" fill="var(--mascot-coin)" strokeWidth="2.2" />
      </g>
    );
  }
  if (mood === "hungry") {
    // mangkok kosong
    return (
      <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
        <path d="M46 91 H74 Q73 104 66 104 H54 Q47 104 46 91Z" fill="var(--mascot-acc)" />
        <ellipse cx="60" cy="91" rx="14" ry="3.2" fill={CREAM} />
      </g>
    );
  }
  return null;
}

function Face({ mood }: { mood: MascotMood }) {
  return (
    <g>
      {mood === "worried" && (
        <g stroke={INK} strokeWidth="2.2" strokeLinecap="round">
          <path d="M40 52.5 L50 49.5" />
          <path d="M80 52.5 L70 49.5" />
          <path d="M92 48 q4 6 0 8 q-4 -2 0 -8z" fill="#8fd0f0" strokeWidth="1.4" />
        </g>
      )}
      {mood === "hungry" && (
        <g stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M40 51.5 Q44 48.5 49 49" />
          <path d="M80 51.5 Q76 48.5 71 49" />
        </g>
      )}
      {mood === "determined" && (
        <g stroke={INK} strokeWidth="2.8" strokeLinecap="round">
          <path d="M39.5 48.5 L51 52" />
          <path d="M80.5 48.5 L69 52" />
        </g>
      )}
      {mood === "shy" && (
        <g stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M40 50 Q45 47.5 50 49.5" />
          <path d="M80 50 Q75 47.5 70 49.5" />
        </g>
      )}
      <Eyes mood={mood} />
      <g className="m-nose">
        <path d="M56.8 66.4 Q60 64.4 63.2 66.4 Q62.4 70 60 70 Q57.6 70 56.8 66.4Z" fill={BLUSH} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      </g>
      <Mouth mood={mood} />
      <g className="m-whisker" stroke={INK} strokeWidth="1.3" strokeLinecap="round" opacity="0.55">
        <path d="M27 77.5 L15 76 M28 81.5 L17 84" />
        <path d="M93 77.5 L105 76 M92 81.5 L103 84" />
      </g>
    </g>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  const line = { stroke: INK, strokeWidth: SW + 0.3, strokeLinecap: "round" as const, fill: "none" };
  switch (mood) {
    case "sleepy":
      return (
        <g {...line}>
          <path d="M40 60 Q45.5 64.5 51 60" />
          <path d="M69 60 Q74.5 64.5 80 60" />
        </g>
      );
    case "party":
    case "eat":
    case "love":
      return (
        <g {...line}>
          <path d="M40 62 Q45.5 54.5 51 62" />
          <path d="M69 62 Q74.5 54.5 80 62" />
        </g>
      );
    case "laugh":
      return (
        <g {...line} strokeLinejoin="round">
          <path d="M41 55.5 L50 60 L41 64.5" />
          <path d="M79 55.5 L70 60 L79 64.5" />
        </g>
      );
    case "surprised":
      return (
        <g>
          {[45.5, 74.5].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="59" r="7.6" fill="#fff" stroke={INK} strokeWidth="2.2" />
              <circle cx={cx} cy="59" r="2.8" fill={INK} />
            </g>
          ))}
        </g>
      );
    case "wink":
      return (
        <g>
          <ellipse cx="45.5" cy="59.5" rx="5.2" ry="6" fill={INK} />
          <circle cx="47.3" cy="57" r="2" fill="#fff" />
          <path {...line} d="M69 61 Q74.5 55.5 80 61" />
        </g>
      );
    case "starry":
      return (
        <g fill="var(--mascot-coin)" stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
          {[45.5, 74.5].map((cx) => (
            <path
              key={cx}
              transform={`translate(${cx} 59.5)`}
              d="M0 -8.5 L2.5 -2.8 L8.4 -2.4 L3.9 1.6 L5.2 7.4 L0 4.3 L-5.2 7.4 L-3.9 1.6 L-8.4 -2.4 L-2.5 -2.8Z"
            />
          ))}
        </g>
      );
    case "dizzy":
      return (
        <g {...line} strokeWidth={2.2}>
          <path d="M41.5 56.5 l8 7 m0 -7 l-8 7" />
          <path d="M70.5 56.5 l8 7 m0 -7 l-8 7" />
        </g>
      );
  }
  // Laper = mata berkaca-kaca (pupil & kilau lebih gede)
  const big = mood === "hungry";
  return (
    <g className="m-look">
      {[45.5, 74.5].map((cx) => (
        <g key={cx} className="m-eye">
          <ellipse cx={cx} cy="59.5" rx={big ? 6.2 : 5.2} ry={big ? 6.8 : 6} fill={INK} />
          <circle cx={cx + 1.8} cy="57" r={big ? 2.5 : 2} fill="#fff" />
          <circle cx={cx - 1.8} cy="62" r={big ? 1.4 : 1} fill="#fff" opacity="0.9" />
        </g>
      ))}
    </g>
  );
}

function Mouth({ mood }: { mood: MascotMood }) {
  const line = { stroke: INK, strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (mood) {
    case "happy":
    case "party":
    case "laugh":
    case "starry":
      return (
        <g>
          <path d="M54 72 Q60 74.5 66 72 Q65.5 81.5 60 81.5 Q54.5 81.5 54 72Z" fill={INK} {...line} />
          <path d="M56.6 79 Q60 75.6 63.4 79 Q60 82 56.6 79Z" fill={BLUSH} />
        </g>
      );
    case "surprised":
      return <ellipse cx="60" cy="77.5" rx="3.6" ry="4.6" fill={INK} />;
    case "determined":
      return <path d="M53 73.5 Q60 80.5 67 73.5" fill="none" {...line} />;
    case "shy":
      return <path d="M55 75 Q57.5 72.8 60 75 Q62.5 77.2 65 75" fill="none" {...line} />;
    case "worried":
      return <path d="M53 77 Q56.5 72.5 60 76 Q63.5 79.5 67 75" fill="none" {...line} />;
    case "hungry":
      return <path d="M55.5 77.5 Q60 72.8 64.5 77.5" fill="none" {...line} />;
    case "sleepy":
    case "dizzy":
      return <ellipse cx="60" cy="76" rx="3" ry={mood === "dizzy" ? 4 : 2.6} fill={INK} />;
    default:
      return (
        <path d="M53 72.5 Q56.5 77 60 72.5 Q63.5 77 67 72.5" fill="none" {...line} />
      );
  }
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
