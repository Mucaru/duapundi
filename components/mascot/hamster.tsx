import type { ThemeId } from "@/lib/theme/themes";
import type { MascotMood } from "./mascot";

/**
 * Gambar "Cimol" si hamster — SVG murni, tanpa state. Semua gerakan ada di
 * globals.css (kelas m-*), semua warna dari CSS var (--mascot-*).
 */

const INK = "var(--mascot-ink)";
const BODY = "var(--mascot-body)";
const SHADE = "var(--mascot-shade)";
const CREAM = "var(--mascot-rim)";
const BLUSH = "var(--mascot-cheek)";
const SW = 2.6;

const BODY_PATH =
  "M60 31 C80 31 91 43 93 60 C95 72 101 80 99 91 C97 103 82 108 60 108 C38 108 23 103 21 91 C19 80 25 72 27 60 C29 43 40 31 60 31Z";

/** Pipi: grup luar = seberapa gembul (makin banyak nyatet), dalam = ngunyah. */
function Cheek({ side, puff, fill }: { side: "l" | "r"; puff: number; fill: string }) {
  return (
    <g className="m-puff" style={{ transform: `scale(${puff})` }}>
      <circle className={`m-cheek m-cheek-${side}`} cx={side === "l" ? 34 : 86} cy="74" r="12.5" fill={fill} />
    </g>
  );
}

export function Hamster({ mood, theme, fullness }: { mood: MascotMood; theme: ThemeId; fullness: number }) {
  const puff = 1 + Math.min(3, Math.max(0, fullness)) * 0.09;

  return (
    <svg viewBox="0 0 120 124" className="h-full w-full" aria-hidden="true">
      <ellipse className="m-shadow" cx="60" cy="114" rx="30" ry="4.5" fill={INK} opacity="0.2" />

      <g className="m-body">
        <g className="m-lean">
          <g className="m-flip">
            {/* buntut & kaki */}
            <circle className="m-tail" cx="100" cy="97" r="5" fill={CREAM} stroke={INK} strokeWidth={SW} />
            <ellipse cx="45" cy="107" rx="9" ry="5" fill={BLUSH} stroke={INK} strokeWidth={SW} />
            <ellipse cx="75" cy="107" rx="9" ry="5" fill={BLUSH} stroke={INK} strokeWidth={SW} />

            {/* kuping */}
            <g className="m-ear-l">
              <circle cx="35" cy="39" r="10" fill={BODY} stroke={INK} strokeWidth={SW} />
              <circle cx="35.5" cy="39.5" r="5.2" fill={BLUSH} />
            </g>
            <g className="m-ear-r">
              <circle cx="85" cy="39" r="10" fill={BODY} stroke={INK} strokeWidth={SW} />
              <circle cx="84.5" cy="39.5" r="5.2" fill={BLUSH} />
            </g>

            {/* Outline badan + pipi digambar duluan biar siluetnya nyatu */}
            <g stroke={INK} strokeWidth={SW * 2} strokeLinejoin="round">
              <path d={BODY_PATH} fill={INK} />
              <Cheek side="l" puff={puff} fill={INK} />
              <Cheek side="r" puff={puff} fill={INK} />
            </g>
            <path d={BODY_PATH} fill={BODY} />
            <path d="M60 31 Q52 40 60 52 Q68 40 60 31Z" fill={SHADE} />
            <ellipse cx="60" cy="96" rx="25" ry="11.5" fill={CREAM} />
            <Cheek side="l" puff={puff} fill={CREAM} />
            <Cheek side="r" puff={puff} fill={CREAM} />
            <ellipse cx="60" cy="74" rx="21" ry="11" fill={CREAM} />
            <ellipse cx="34" cy="72" rx="5.4" ry="3.4" fill={BLUSH} opacity="0.8" />
            <ellipse cx="86" cy="72" rx="5.4" ry="3.4" fill={BLUSH} opacity="0.8" />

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
        <g className="m-seed-drop">
          <Seed x={60} y={68} />
        </g>
      )}

      {mood === "sleepy" && (
        <g fill="var(--mascot-zzz)" fontFamily="var(--font-jakarta), sans-serif" fontWeight="800">
          <text className="m-zzz" x="98" y="34" fontSize="13">z</text>
          <text className="m-zzz m-zzz-2" x="105" y="25" fontSize="10">z</text>
        </g>
      )}
    </svg>
  );
}

function Seed({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 -9 C6 -3 6 7 0 8 C-6 7 -6 -3 0 -9Z" fill="#4a4038" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M-1.8 -2 Q-3 2 -1.8 5.4 M1.8 -2 Q3 2 1.8 5.4" fill="none" stroke="#f4ead8" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  );
}

function HeldItem({ mood }: { mood: MascotMood }) {
  if (mood === "happy" || mood === "party") {
    return (
      <g>
        <circle cx="60" cy="91" r="8.6" fill="var(--mascot-coin)" stroke={INK} strokeWidth="2.2" />
        <path d="M60 87.4v7.2" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </g>
    );
  }
  if (mood === "calm") return <Seed x={60} y={91} />;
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
      return (
        <g>
          <path d="M54 72 Q60 74.5 66 72 Q65.5 81.5 60 81.5 Q54.5 81.5 54 72Z" fill={INK} {...line} />
          <path d="M56.6 79 Q60 75.6 63.4 79 Q60 82 56.6 79Z" fill={BLUSH} />
          <rect x="57.4" y="73" width="5.2" height="3.4" rx="1" fill="#fff" />
        </g>
      );
    case "worried":
      return <path d="M53 77 Q56.5 72.5 60 76 Q63.5 79.5 67 75" fill="none" {...line} />;
    case "hungry":
      return <path d="M55.5 77.5 Q60 72.8 64.5 77.5" fill="none" {...line} />;
    case "sleepy":
    case "dizzy":
      return <ellipse cx="60" cy="76" rx="3" ry={mood === "dizzy" ? 4 : 2.6} fill={INK} />;
    default:
      return (
        <g>
          <rect x="57.6" y="73" width="4.8" height="4.6" rx="1.2" fill="#fff" stroke={INK} strokeWidth="1.4" />
          <path d="M53 72.5 Q56.5 77 60 72.5 Q63.5 77 67 72.5" fill="none" {...line} />
        </g>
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
