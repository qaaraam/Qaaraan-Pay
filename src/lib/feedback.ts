import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { allowed } from "@/lib/roles";

/** What people tell us from /account/feedback, and the staff page that shows it. */
export const FEEDBACK_KINDS = ["PROBLEM", "CONFUSING", "IDEA", "PRAISE"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_MAX = 1000;
const HOURLY_LIMIT = 10;

/** Only the kind of page is kept, such as "/groups/chat": never which group it was. */
export function cleanPage(from: string) {
  const m = from.match(/^\/(?!\/)([a-z0-9/-]*)(\?view=[a-z]+)?$/i);
  if (!m) return "";
  return (`/${m[1]}`.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "") + (m[2] ?? "")).slice(0, 80);
}

export async function sendFeedback(viewer: Viewer, input: { kind: string; text: string; from: string }, now = new Date()) {
  const kind = FEEDBACK_KINDS.find((k) => k === input.kind);
  if (!kind) throw new GroupError("Choose what your message is about.");
  const text = input.text.trim();
  if (text.length < 5) throw new GroupError("Write a little more, so we understand.");
  if (text.length > FEEDBACK_MAX) throw new GroupError(`A message can be at most ${FEEDBACK_MAX} characters.`);
  const recent = await db.feedback.count({ where: { userId: viewer.id, createdAt: { gt: new Date(now.getTime() - 60 * 60_000) } } });
  if (recent >= HOURLY_LIMIT) throw new GroupError("You have sent many messages. Wait an hour, then send more.");
  await db.feedback.create({ data: { userId: viewer.id, kind, text, page: cleanPage(input.from) } });
  await audit({ action: "feedback.sent", actorId: viewer.id });
}

export async function listFeedback(viewer: Viewer, done: boolean, page: number) {
  if (!allowed(viewer, "feedback.view")) throw new Error("Not allowed.");
  const take = 30;
  const where = done ? { doneAt: { not: null } } : { doneAt: null };
  const [rows, total] = await Promise.all([
    db.feedback.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, include: { user: { select: { email: true } } } }),
    db.feedback.count({ where }),
  ]);
  await audit({ action: "staff.viewed_feedback", actorId: viewer.id, detail: { page } });
  return { rows, total, pages: Math.max(1, Math.ceil(total / take)) };
}

export async function setFeedbackDone(viewer: Viewer, id: string, done: boolean) {
  if (!allowed(viewer, "feedback.view")) throw new Error("Not allowed.");
  await db.feedback.updateMany({ where: { id }, data: { doneAt: done ? new Date() : null } });
}
