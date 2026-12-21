"use client";

import { useSyncExternalStore } from "react";
import { getStoredTheme, setStoredTheme, subscribeTheme, type ThemeId } from "@/lib/theme/themes";

/**
 * Satu sumber kebenaran buat tema (external store), jadi semua komponen
 * yang pakai hook ini — maskot, picker, kartu saldo — selalu sinkron.
 * Server snapshot "default" biar hydration aman; DOM-nya sendiri udah
 * dipasang duluan sama THEME_BOOT_SCRIPT di layout.
 */
export function useTheme() {
  const theme = useSyncExternalStore<ThemeId>(subscribeTheme, getStoredTheme, () => "default");
  return { theme, setTheme: setStoredTheme };
}
