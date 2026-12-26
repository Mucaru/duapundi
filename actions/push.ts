"use server";

import { createClient } from "@/lib/supabase/server";
import { isPushConfigured, isPushEndpoint, sendPush, type StoredSubscription } from "@/lib/push/send";

type Result = { error: string | null };

export async function savePushSubscription(sub: StoredSubscription, timezone: string): Promise<Result> {
  if (!isPushConfigured()) return { error: "Server belum disetel buat kirim notifikasi." };
  if (!isPushEndpoint(sub.endpoint)) return { error: "Browser ini belum didukung." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Login dulu ya." };

  const { error } = await supabase.from("push_subscriptions").insert({
    endpoint: sub.endpoint,
    p256dh: sub.p256dh,
    auth: sub.auth,
    timezone,
    user_id: user.id,
  });
  if (error) return { error: "Gagal nyimpen. Migration 0010 udah dijalanin?" };

  const sent = await sendPush(sub, { title: "Cemong siap ngingetin!", body: "Nanti malam aku colek kalau kamu belum nyatet." });
  if (sent === "ok") return { error: null };
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  return { error: "Notifikasi tes gagal terkirim. Coba lagi nanti." };
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}
