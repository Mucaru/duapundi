import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { isAutoTransaction } from "@/lib/recurring";
import { isPushConfigured, sendPush, type StoredSubscription } from "@/lib/push/send";

export const maxDuration = 60;

const BODIES = [
  "Hari ini jajan apa aja? Catat bentar yuk, 3 detik doang.",
  "Aku belum makan ikan hari ini. Satu catatan aja, ya?",
  "Sebelum rebahan, cek dompet dulu yuk!",
  "Nihil jajan hari ini? Hebat! Kalau ada, catat ya.",
];

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

function todayIn(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return todayIn("Asia/Jakarta");
  }
}

/** Dipanggil Vercel Cron tiap malam: colek yang hari ini belum nyatet. */
export async function GET(request: Request) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !isPushConfigured()) return Response.json({ error: "env belum lengkap" }, { status: 500 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, user_id, timezone");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const count = { ok: 0, gone: 0, failed: 0, skipped: 0 };
  const noted = new Map<string, Promise<boolean>>();
  const hasNoted = (userId: string, day: string) => {
    const k = `${userId}:${day}`;
    let p = noted.get(k);
    if (!p) {
      p = (async () => {
        // edited_by = yang nyatet (user_id bisa pasangan, kalau patungan)
        const { data } = await supabase
          .from("transactions")
          .select("id")
          .eq("edited_by_user_id", userId)
          .eq("date", day)
          .is("deleted_at", null)
          .limit(50);
        return (data ?? []).some((t) => !isAutoTransaction(t.id));
      })();
      noted.set(k, p);
    }
    return p;
  };

  const body = BODIES[new Date().getUTCDate() % BODIES.length];
  await Promise.all(
    (subs ?? []).map(async (s: StoredSubscription & { user_id: string; timezone: string }) => {
      if (await hasNoted(s.user_id, todayIn(s.timezone))) {
        count.skipped++;
        return;
      }
      const result = await sendPush(s, { title: "Meong! Belum nyatet nih", body });
      count[result]++;
      if (result === "gone") await supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    })
  );
  return Response.json(count);
}
