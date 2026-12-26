const KEY = "mt_roam_off";

/** Cemong boleh jalan-jalan di layar? Default ya, bisa dimatiin di Akun. */
export function isRoamEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "1";
  } catch {
    return true;
  }
}

export function setRoamEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "1");
  } catch {
    // storage diblokir — preferensi gak kesimpen, gak fatal
  }
}

export const ROAM_CALL_EVENT = "mt-roam-call";
export const callCemong = () => window.dispatchEvent(new Event(ROAM_CALL_EVENT));

// Lagi jalan-jalan? Maskot yang "tinggal" di kartu/sidebar ikut ngilang,
// biar kucingnya cuma satu.
let roaming = false;
const listeners = new Set<() => void>();
export const getRoaming = () => roaming;
export function setRoaming(value: boolean): void {
  if (roaming === value) return;
  roaming = value;
  listeners.forEach((l) => l());
}
export function subscribeRoaming(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
