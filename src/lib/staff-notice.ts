import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { phoneCount, pushOn, pushTo } from "@/lib/push";
import { allowed } from "@/lib/roles";

/**
 * A notification from Qaaraan Pay (super admin or admin) to the phone of everyone who switched
 * notifications on. Locked accounts get nothing. At most one every 5 minutes, and each send is in the access log.
 */
export const NOTICE_MAX = 200;
export type NoticeResult = { ok: boolean; message: string };

export async function noticeSetup() {
  return { keys: pushOn(), phones: await phoneCount() };
}

export async function sendNotice(viewer: Viewer, text: string, now = new Date()): Promise<NoticeResult> {
  if (!allowed(viewer, "notice.send")) return { ok: false, message: "Not allowed." };
  if (!pushOn()) return { ok: false, message: "Notifications are not set up: VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are missing in Vercel." };
  const body = text.replace(/\s+/g, " ").trim();
  if (body.length < 5) return { ok: false, message: "Write a message of at least 5 characters." };
  if (body.length > NOTICE_MAX) return { ok: false, message: `A notice can be at most ${NOTICE_MAX} characters.` };

  const recent = await db.auditLog.findFirst({
    where: { action: "staff.sent_notice", actorId: viewer.id, at: { gt: new Date(now.getTime() - 5 * 60_000) } },
    select: { id: true },
  });
  if (recent) return { ok: false, message: "You sent a notice in the last 5 minutes. Wait a little before sending another." };

  const people = await db.user.findMany({ where: { lockedAt: null, pushPhones: { some: {} } }, select: { id: true } });
  const sent = await pushTo(
    people.map((p) => p.id),
    { title: "Qaaraan Pay", body, url: "/account", tag: "qaaraan-pay-notice" },
  );
  await audit({ action: "staff.sent_notice", actorId: viewer.id, targetType: "notice", detail: { phones: sent, characters: body.length } });
  return { ok: true, message: sent === 1 ? "Sent to 1 phone." : `Sent to ${sent} phones.` };
}
