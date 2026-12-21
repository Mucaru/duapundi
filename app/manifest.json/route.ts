import { cookies } from "next/headers";
import { THEMES, THEME_COOKIE } from "@/lib/theme/themes";

/**
 * Manifest PWA dinamis. Di Android, Chrome ngewarnain status bar &
 * bar navigasi bawah HP pakai `theme_color` dari MANIFEST (bukan dari
 * CSS halaman), dan nilainya ke-bake waktu install / update WebAPK.
 * Dulu statis #1F5C4E → garis ijo di bawah HP apa pun temanya.
 * Sekarang ngikutin tema pilihan user (cookie `mt_theme`, di-set tiap
 * ganti tema). Link manifest pakai crossOrigin="use-credentials" biar
 * cookie-nya ikut kekirim.
 */
export async function GET() {
  const jar = await cookies();
  const id = jar.get(THEME_COOKIE)?.value;
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];

  const manifest = {
    id: "/",
    name: "Money Tracker",
    short_name: "MoneyTracker",
    description: "Catat pemasukan & pengeluaran kalian berdua, kapan aja, walau offline.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: theme.statusBarColor,
    theme_color: theme.statusBarColor,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };

  return new Response(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "private, no-cache",
      Vary: "Cookie",
    },
  });
}
