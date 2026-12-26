import "server-only";
import { sendNotification } from "web-push";
import { VAPID_PUBLIC_KEY } from "./public-key";

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

// Endpoint datang dari browser user & kita yang nge-request ke sana, jadi
// cuma boleh ke layanan push resmi (cegah SSRF).
const PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"];

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export const isPushConfigured = () => Boolean(process.env.VAPID_PRIVATE_KEY);

/** "gone" = langganannya udah mati, boleh dihapus. */
export async function sendPush(sub: StoredSubscription, message: { title: string; body: string }): Promise<"ok" | "gone" | "failed"> {
  if (!isPushEndpoint(sub.endpoint)) return "gone";
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(message),
      {
        TTL: 4 * 3600,
        timeout: 8000,
        vapidDetails: {
          subject: "https://duapundi.vercel.app",
          publicKey: VAPID_PUBLIC_KEY,
          privateKey: process.env.VAPID_PRIVATE_KEY!,
        },
      }
    );
    return "ok";
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? "gone" : "failed";
  }
}
