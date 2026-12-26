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
