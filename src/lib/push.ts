import "server-only";
import webpush from "web-push";
import { db } from "@/lib/db";
import { OPERATOR } from "@/lib/legal";

/**
 * Push notifications to phones where the person switched them on (Account page).
 * Off unless VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are set (free; made once with
 * `npx web-push generate-vapid-keys`, kept in Vercel, never in the code).
 * Like emails, a notice from a group never carries group data (no names, amounts or message
 * text): only that something happened, and a link. Staff notices carry the text staff wrote.
 */
export type PushNotice = { title: string; body: string; url: string; tag?: string };
export type PushLang = "en" | "so";

export function pushKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

export const pushOn = () => !!pushKeys();
export const pushPublicKey = () => pushKeys()?.publicKey ?? null;

type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<unknown>;
let sender: Sender | null = null;
/** For tests: stand in for the push services. */
export function setPushSender(fake: Sender | null) {
  sender = fake;
}

function send(): Sender {
  if (sender) return sender;
  const keys = pushKeys()!;
  const subject = `mailto:${OPERATOR.email ?? "support@qaaraanpay.com"}`;
  return (sub, payload) => webpush.sendNotification(sub, payload, { vapidDetails: { subject, ...keys }, TTL: 60 * 60 * 24 });
}

export async function savePhone(userId: string, sub: { endpoint: string; p256dh: string; auth: string; lang: PushLang }) {
  // The same phone signed in as someone else moves to the new person.
  await db.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { userId, ...sub },
    update: { userId, p256dh: sub.p256dh, auth: sub.auth, lang: sub.lang },
  });
}

export async function removePhone(userId: string, endpoint: string) {
  await db.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

export async function phoneCount(userIds?: string[]) {
  return db.pushSubscription.count({ where: userIds ? { userId: { in: userIds } } : {} });
}

/**
 * Sends to every phone of these people (or everyone, for null), in each phone's language when the
 * notice is a function. Never throws; returns how many phones got it.
 */
export async function pushTo(userIds: string[] | null, notice: PushNotice | ((lang: PushLang) => PushNotice)): Promise<number> {
  if (!pushOn() && !sender) return 0;
  if (userIds && userIds.length === 0) return 0;
  const phones = await db.pushSubscription.findMany({ where: userIds ? { userId: { in: userIds } } : {} });
  const go = send();
  let sent = 0;
  await Promise.all(
    phones.map(async (p) => {
      try {
        const n = typeof notice === "function" ? notice(p.lang === "so" ? "so" : "en") : notice;
        await go({ endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } }, JSON.stringify(n));
        sent++;
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        // 404 and 410: the person removed the app or switched notifications off on the phone.
        if (code === 404 || code === 410) await db.pushSubscription.deleteMany({ where: { id: p.id } });
      }
    }),
  );
  return sent;
}
