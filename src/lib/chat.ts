import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { loadGroup, type LoadedGroup } from "@/lib/groups";

/**
 * The group chat. Only active members (not paused) can read or write. Text is encrypted with
 * the group key. Messages cannot be edited: the sender can delete their own, and the odayga
 * can remove any, and the place stays with a note so nothing disappears silently.
 */

export const MAX_MESSAGE = 1000;
export const PER_MINUTE = 20;
const SHOW = 150;

export async function postMessage(viewer: Viewer, groupId: string, text: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) throw new GroupError("You are not in this group.");
  const body = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!body) throw new GroupError("Write a message first.");
  if (body.length > MAX_MESSAGE) throw new GroupError(`A message can be at most ${MAX_MESSAGE} characters.`);
  const recent = await db.message.count({
    where: { membershipId: loaded.me.membershipId, createdAt: { gte: new Date(Date.now() - 60_000) } },
  });
  if (recent >= PER_MINUTE) throw new GroupError("You are sending messages too fast. Wait a minute.");
  await db.message.create({ data: { groupId, membershipId: loaded.me.membershipId, bodyEnc: loaded.cipher.enc("message", body) } });
  await markRead(loaded);
}

export async function deleteMessage(viewer: Viewer, groupId: string, messageId: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) throw new GroupError("You are not in this group.");
  const message = await db.message.findFirst({ where: { id: messageId, groupId } });
  if (!message || message.deletedAt) throw new GroupError("That message was not found.");
  const own = message.membershipId === loaded.me.membershipId;
  if (!own && loaded.me.role !== "ODAYGA") throw new GroupError("You can only delete your own messages.");
  await db.message.update({
    where: { id: messageId },
    // The text is removed for good, not just hidden.
    data: { deletedAt: new Date(), deletedById: loaded.me.membershipId, bodyEnc: loaded.cipher.enc("message", "") },
  });
  await audit({ action: own ? "chat.deleted_own" : "chat.removed_by_odayga", actorId: viewer.id, targetType: "group", targetId: groupId });
}

/** The latest messages, oldest first. */
export async function readChat(loaded: LoadedGroup) {
  const [rows, all] = await Promise.all([
    db.message.findMany({ where: { groupId: loaded.group.id }, orderBy: { createdAt: "desc" }, take: SHOW }),
    db.membership.findMany({ where: { groupId: loaded.group.id } }),
  ]);
  const names = new Map(all.map((m) => [m.id, loaded.cipher.dec("display-name", m.displayNameEnc)]));
  const photoByUser = new Map((await db.user.findMany({ where: { id: { in: all.map((m) => m.userId) } }, select: { id: true, image: true } })).map((p) => [p.id, p.image]));
  const imageOf = new Map(all.map((m) => [m.id, photoByUser.get(m.userId) ?? null]));
  const odayga = loaded.members.find((m) => m.role === "ODAYGA")?.membershipId;
  return rows.reverse().map((m) => ({
    id: m.id,
    at: m.createdAt,
    who: names.get(m.membershipId) ?? "Former member",
    image: imageOf.get(m.membershipId) ?? null,
    mine: m.membershipId === loaded.me.membershipId,
    fromOdayga: m.membershipId === odayga,
    text: m.deletedAt ? null : loaded.cipher.dec("message", m.bodyEnc),
    deleted: m.deletedAt ? (m.deletedById === m.membershipId ? "Deleted by the sender" : "Removed by the odayga") : null,
  }));
}

export async function markRead(loaded: LoadedGroup) {
  await db.membership.update({ where: { id: loaded.me.membershipId }, data: { chatReadAt: new Date() } });
}

/** How many messages from others arrived since the member last opened the chat. */
export async function unreadCount(loaded: LoadedGroup) {
  const me = await db.membership.findUniqueOrThrow({ where: { id: loaded.me.membershipId }, select: { chatReadAt: true, joinedAt: true } });
  return db.message.count({
    where: {
      groupId: loaded.group.id,
      deletedAt: null,
      membershipId: { not: loaded.me.membershipId },
      createdAt: { gt: me.chatReadAt ?? me.joinedAt },
    },
  });
}
