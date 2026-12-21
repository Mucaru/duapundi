export type ThemeId = "default" | "malam" | "glass" | "pink" | "natal" | "summer";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  /** [primary, accent, background, surface] — buat preview mini di picker */
  swatch: [string, string, string, string];
  /** <meta name="theme-color"> — status bar HP ikut tema. Disamain sama
   *  warna BACKGROUND (bukan primary) karena header app sekarang nyatu
   *  sama background, jadi status bar keliatan "nyambung". */
  statusBarColor: string;
  dark?: boolean;
}

export const THEMES: ThemeDefinition[] = [
  { id: "default", name: "Klasik", tagline: "Hijau hutan, tenang", swatch: ["#1F5C4E", "#E0895F", "#F4F1EA", "#FFFDF8"], statusBarColor: "#F4F1EA" },
  { id: "malam", name: "Malam", tagline: "Gelap, adem di mata", swatch: ["#7FD6B4", "#F2A36B", "#101614", "#18201D"], statusBarColor: "#101614", dark: true },
  { id: "glass", name: "Glass", tagline: "Kaca buram, lembut", swatch: ["#3B6FA0", "#E2A26B", "#DCE6F4", "#FFFFFF"], statusBarColor: "#DCE6F4" },
  { id: "pink", name: "Pink", tagline: "Manis tapi tegas", swatch: ["#C94F7C", "#F2A6C4", "#FCF1F4", "#FFFFFF"], statusBarColor: "#FCF1F4" },
  { id: "natal", name: "Natal", tagline: "Merah hangat & emas", swatch: ["#8C1F28", "#C99A3E", "#F8F4EC", "#FFFDF8"], statusBarColor: "#F8F4EC" },
  { id: "summer", name: "Summer", tagline: "Jeruk & laut", swatch: ["#D9751C", "#2E9A9A", "#FFF7EA", "#FFFFFF"], statusBarColor: "#FFF7EA" },
];

export const THEME_STORAGE_KEY = "money_tracker_theme";
/** Cookie kembaran localStorage — dibaca server buat manifest PWA dinamis. */
export const THEME_COOKIE = "mt_theme";

function writeThemeCookie(theme: ThemeId) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
}
const THEME_EVENT = "mt-theme-change";

function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v);
}

export function getStoredTheme(): ThemeId {
  if (typeof window === "undefined") return "default";
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : "default";
  } catch {
    return "default";
  }
}

export function applyTheme(theme: ThemeId): void {
  const root = document.documentElement;
  const def = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  if (theme === "default") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  root.style.colorScheme = def.dark ? "dark" : "light";

  // Status bar HP (PWA) — Next cuma set nilai awal statis, jadi update manual.
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = def.statusBarColor;
}

/** Ganti tema: apply ke DOM, simpan, & kabarin semua subscriber (termasuk
 *  tab lain lewat event `storage`). Dulu tiap komponen punya useState
 *  sendiri jadi maskot di kartu gak ikut ganti pas tema dipilih — bug. */
export function setStoredTheme(theme: ThemeId): void {
  applyTheme(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode — tetap apply, cuma gak persist */
  }
  writeThemeCookie(theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeTheme(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      applyTheme(getStoredTheme());
      cb();
    }
  };
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Script blocking di <head>: pasang data-theme + theme-color SEBELUM
 *  first paint, jadi gak ada "kedip" tema Klasik dulu (termasuk di halaman
 *  login & layar PIN yang dulu gak pernah kena tema sama sekali). */
export const THEME_BOOT_SCRIPT = `(function(){try{var m=${JSON.stringify(
  Object.fromEntries(THEMES.map((t) => [t.id, [t.statusBarColor, t.dark ? 1 : 0]]))
)};var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(!t||!Object.prototype.hasOwnProperty.call(m,t))t="default";var r=document.documentElement;if(t!=="default")r.setAttribute("data-theme",t);r.style.colorScheme=m[t][1]?"dark":"light";var e=document.querySelector('meta[name="theme-color"]');if(e)e.setAttribute("content",m[t][0]);document.cookie=${JSON.stringify(THEME_COOKIE)}+"="+t+"; path=/; max-age=31536000; samesite=lax";}catch(_){}})();`;
