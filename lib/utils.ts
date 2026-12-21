import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format Rupiah tanpa desimal, dengan pemisah ribuan. */
export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Format ringkas buat ruang sempit: 1,2 jt / 850 rb. */
export function formatIDRShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000).toLocaleString("id-ID")} rb`;
  return `${sign}${abs}`;
}

/**
 * Tanggal YYYY-MM-DD menurut zona waktu LOKAL device. Jangan pakai
 * `toISOString().slice(0, 10)` — itu UTC, jadi di WIB transaksi jam
 * 00:00–07:00 kecatat sebagai tanggal kemarin.
 */
export function localISODate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function shiftDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return localISODate(new Date(y, m - 1, d + delta));
}

/** "2026-12-21" → Date lokal tengah malam (bukan UTC). */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function greetingForHour(h: number = new Date().getHours()): string {
  if (h < 4) return "Begadang nih";
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}
