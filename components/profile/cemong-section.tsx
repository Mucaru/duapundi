"use client";

import { useEffect, useState } from "react";
import { Bell, PawPrint } from "lucide-react";
import { SwitchRow } from "@/components/ui/switch-row";
import { disablePush, enablePush, hasPush, pushSupport } from "@/lib/push/client";
import { callCemong, isRoamEnabled, setRoamEnabled } from "@/lib/roam";

export function CemongSection() {
  const [roam, setRoam] = useState(isRoamEnabled);
  const [push, setPush] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [support] = useState(pushSupport);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    let alive = true;
    void hasPush().then((v) => alive && setPush(v));
    return () => {
      alive = false;
    };
  }, []);

  async function togglePush() {
    setBusy(true);
    setMessage(null);
    try {
      if (push) {
        await disablePush();
        setPush(false);
      } else {
        const error = await enablePush();
        setPush(!error);
        setMessage(error ?? "Aktif! Cek notifikasi tes dari Cemong.");
      }
    } catch {
      setMessage("Gagal. Pastiin lagi online, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const pushHint =
    support === "ios-install"
      ? "Di iPhone, pasang dulu app ini ke Layar Utama"
      : support === "unsupported"
        ? "Browser ini gak dukung notifikasi"
        : "Dicolek sekitar jam 7–8 malam WIB kalau belum nyatet";

  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Cemong</h2>
      <div className="theme-surface divide-y divide-border overflow-hidden rounded-[1.5rem] border border-border bg-surface">
        <SwitchRow icon={Bell} label="Pengingat harian" hint={pushHint} on={push} disabled={busy || support !== "ok"} onToggle={togglePush} />
        {message && <p role="status" className="px-4 py-3 text-xs font-semibold text-ink">{message}</p>}
        <SwitchRow
          icon={PawPrint}
          label="Cemong jalan-jalan"
          hint={still ? "Animasi HP lagi mati (mode hemat baterai / aksesibilitas), jadi dia diem" : "Sesekali lewat di layar buat nyemangatin"}
          on={roam}
          onToggle={() => {
            setRoamEnabled(!roam);
            setRoam(!roam);
          }}
        />
        {!still && (
          <button type="button" onClick={callCemong} className="tap-feedback h-12 w-full text-sm font-bold text-primary">
            Panggil Cemong sekarang
          </button>
        )}
      </div>
    </section>
  );
}
