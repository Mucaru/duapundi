import { deletePushSubscription, savePushSubscription } from "@/actions/push";
import { VAPID_PUBLIC_KEY } from "./public-key";

export function pushSupport(): "ok" | "ios-install" | "unsupported" {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "ok";
  return /iphone|ipad/i.test(navigator.userAgent) ? "ios-install" : "unsupported";
}

/** `ready` gantung selamanya kalau gak ada service worker (misal mode dev). */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
  ]);
}

export async function hasPush(): Promise<boolean> {
  if (pushSupport() !== "ok" || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return Boolean(await reg?.pushManager.getSubscription());
}

/** Balikin pesan error, atau null kalau sukses. */
export async function enablePush(): Promise<string | null> {
  if ((await Notification.requestPermission()) !== "granted") return "Izin notifikasi ditolak. Nyalain lewat pengaturan browser.";
  const reg = await registration();
  if (!reg) return "App belum siap, coba muat ulang.";
  // Langganan lama bisa punya akun lain di device ini → bikin baru.
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_PUBLIC_KEY });
  const { keys } = sub.toJSON();
  const { error } = await savePushSubscription(
    { endpoint: sub.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" },
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  if (error) await sub.unsubscribe();
  return error;
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager?.getSubscription();
  if (!sub) return;
  await sub.unsubscribe();
  await deletePushSubscription(sub.endpoint).catch(() => {}); // server bersihin sendiri nanti
}
