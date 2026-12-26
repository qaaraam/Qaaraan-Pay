import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { loadGroup, type LoadedGroup } from "@/lib/groups";
import { pushTo } from "@/lib/push";
import { dictFor } from "@/i18n/server";

/**
 * The group chat, and private messages between two members. Only active members (not paused) can
 * read or write. A private message is shown only to its sender and the member it was sent to, not
 * to the odayga or anyone else. Every query here must say which of the two it wants (toMembershipId).
 * Text is encrypted with the group key. The sender can edit their own for 15 minutes (marked as edited) and delete
 * it at any time; the odayga can remove any group message, and the place stays with a note so nothing disappears silently.
 */

export const MAX_MESSAGE = 1000;
export const PER_MINUTE = 20;
export const EDIT_MINUTES = 15;
const SHOW = 150;

/** Which messages belong to one conversation: the group's, or those between me and one member. */
function conversation(me: string, withId: string | null) {
  return withId === null
    ? { toMembershipId: null }
    : { OR: [{ membershipId: me, toMembershipId: withId }, { membershipId: withId, toMembershipId: me }] };
}

function tidy(text: string) {
  const body = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!body) throw new GroupError("Write a message first.");
  if (body.length > MAX_MESSAGE) throw new GroupError(`A message can be at most ${MAX_MESSAGE} characters.`);
  return body;
}

/** `to` is a member's id for a private message, or null for the whole group. */
export async function postMessage(viewer: Viewer, groupId: string, text: string, to: string | null = null, replyTo: string | null = null) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) throw new GroupError("You are not in this group.");
  const body = tidy(text);
  if (to !== null && !canMessage(loaded, to)) throw new GroupError("Choose someone who is in the group now.");
  const recent = await db.message.count({
    where: { membershipId: loaded.me.membershipId, createdAt: { gte: new Date(Date.now() - 60_000) } },
  });
  if (recent >= PER_MINUTE) throw new GroupError("You are sending messages too fast. Wait a minute.");
  // A reply may only quote the same conversation, so a private message can never be quoted to others.
  if (replyTo !== null) {
    const quoted = await db.message.findFirst({ where: { id: replyTo, groupId, deletedAt: null, ...conversation(loaded.me.membershipId, to) } });
    if (!quoted) throw new GroupError("That message was not found.");
  }
  await db.message.create({ data: { groupId, membershipId: loaded.me.membershipId, replyToId: replyTo, toMembershipId: to, bodyEnc: loaded.cipher.enc("message", body) } });
  await markRead(loaded, to);
  if (loaded.me.role === "ODAYGA") await pushFromOdayga(loaded, groupId, to);
}

/**
 * A message from the group head goes to members' phones as a notification: to the whole group, or to
 * the one member it was sent to. Like emails, it says only that the head wrote, never the text.
 * Active members only (paused members are not in `members`). It never stops the message being sent.
 */
async function pushFromOdayga(loaded: LoadedGroup, groupId: string, to: string | null) {
  const people = loaded.members.filter((m) => m.membershipId !== loaded.me.membershipId && (to === null || m.membershipId === to));
  const url = `/groups/${groupId}/chat?to=${to === null ? "everyone" : loaded.me.membershipId}`;
  try {
    await pushTo(
      people.map((m) => m.userId),
      (lang) =>
        to === null
          ? { title: "Qaaraan Pay", body: dictFor(lang)["push.headToGroup"], url, tag: `chat-${groupId}` }
          : { title: "Qaaraan Pay", body: dictFor(lang)["push.headToYou"], url, tag: `chat-${groupId}-me` },
    );
  } catch {
    // A notice must never stop the message.
  }
}

/** Another person who is in the group now. */
export function canMessage(loaded: LoadedGroup, membershipId: string) {
  return membershipId !== loaded.me.membershipId && loaded.members.some((m) => m.membershipId === membershipId);
}

export async function editMessage(viewer: Viewer, groupId: string, messageId: string, text: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) throw new GroupError("You are not in this group.");
  // Only my own: nobody edits another person's words, the odayga included.
  const message = await db.message.findFirst({ where: { id: messageId, groupId, membershipId: loaded.me.membershipId, deletedAt: null } });
  if (!message) throw new GroupError("That message was not found.");
  if (message.toMembershipId && !canMessage(loaded, message.toMembershipId)) throw new GroupError("Choose someone who is in the group now.");
  if (Date.now() - message.createdAt.getTime() > EDIT_MINUTES * 60_000) throw new GroupError("A message can only be edited for 15 minutes.");
  const body = tidy(text);
  if (body === loaded.cipher.dec("message", message.bodyEnc)) return;
  await db.message.update({ where: { id: messageId }, data: { bodyEnc: loaded.cipher.enc("message", body), editedAt: new Date() } });
}

export async function deleteMessage(viewer: Viewer, groupId: string, messageId: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) throw new GroupError("You are not in this group.");
  const message = await db.message.findFirst({ where: { id: messageId, groupId } });
  if (!message || message.deletedAt) throw new GroupError("That message was not found.");
  const own = message.membershipId === loaded.me.membershipId;
  // A private message can only be deleted by its sender. To anyone else, odayga included, it does not exist.
  if (message.toMembershipId && !own) throw new GroupError("That message was not found.");
  if (!own && loaded.me.role !== "ODAYGA") throw new GroupError("You can only delete your own messages.");
  await db.message.update({
    where: { id: messageId },
    // The text is removed for good, not just hidden.
    data: { deletedAt: new Date(), deletedById: loaded.me.membershipId, bodyEnc: loaded.cipher.enc("message", "") },
  });
  await audit({ action: own ? "chat.deleted_own" : "chat.removed_by_odayga", actorId: viewer.id, targetType: "group", targetId: groupId });
}

/** The latest messages, oldest first: the group's, or those between me and one member. */
export async function readChat(loaded: LoadedGroup, withId: string | null = null) {
  const me = loaded.me.membershipId;
  const which = conversation(me, withId);
  const [rows, all] = await Promise.all([
    db.message.findMany({ where: { groupId: loaded.group.id, ...which }, orderBy: { createdAt: "desc" }, take: SHOW }),
    db.membership.findMany({ where: { groupId: loaded.group.id } }),
  ]);
  const names = new Map(all.map((m) => [m.id, loaded.cipher.dec("display-name", m.displayNameEnc)]));
  const photoByUser = new Map((await db.user.findMany({ where: { id: { in: all.map((m) => m.userId) } }, select: { id: true, image: true } })).map((p) => [p.id, p.image]));
  const imageOf = new Map(all.map((m) => [m.id, photoByUser.get(m.userId) ?? null]));
  const odayga = loaded.members.find((m) => m.role === "ODAYGA")?.membershipId;
  const quotedIds = rows.flatMap((m) => (m.replyToId ? [m.replyToId] : []));
  const quoted = new Map(
    (await db.message.findMany({ where: { id: { in: quotedIds }, groupId: loaded.group.id, ...which } })).map(
      (q) => [q.id, { who: names.get(q.membershipId) ?? "Former member", text: q.deletedAt ? null : loaded.cipher.dec("message", q.bodyEnc) }] as const,
    ),
  );
  const editableSince = Date.now() - EDIT_MINUTES * 60_000;
  return rows.reverse().map((m) => ({
    id: m.id,
    at: m.createdAt,
    who: names.get(m.membershipId) ?? "Former member",
    image: imageOf.get(m.membershipId) ?? null,
    mine: m.membershipId === loaded.me.membershipId,
    fromOdayga: m.membershipId === odayga,
    text: m.deletedAt ? null : loaded.cipher.dec("message", m.bodyEnc),
    reply: (m.replyToId && !m.deletedAt && quoted.get(m.replyToId)) || null,
    edited: !!m.editedAt && !m.deletedAt,
    canEdit: m.membershipId === me && !m.deletedAt && m.createdAt.getTime() > editableSince,
    deleted: m.deletedAt ? (m.deletedById === m.membershipId ? "Deleted by the sender" : "Removed by the odayga") : null,
  }));
}

/** Marks the group chat as read, or the private messages one member sent me. */
export async function markRead(loaded: LoadedGroup, withId: string | null = null) {
  if (withId === null) {
    await db.membership.update({ where: { id: loaded.me.membershipId }, data: { chatReadAt: new Date() } });
    return;
  }
  await db.message.updateMany({
    where: { groupId: loaded.group.id, membershipId: withId, toMembershipId: loaded.me.membershipId, readAt: null },
    data: { readAt: new Date() },
  });
}

/** New messages from others since I last looked: in the group chat, and privately from each member. */
export async function unreadByChat(loaded: LoadedGroup) {
  const me = await db.membership.findUniqueOrThrow({ where: { id: loaded.me.membershipId }, select: { chatReadAt: true, joinedAt: true } });
  const [group, direct] = await Promise.all([
    db.message.count({
      where: {
        groupId: loaded.group.id,
        toMembershipId: null,
        deletedAt: null,
        membershipId: { not: loaded.me.membershipId },
        createdAt: { gt: me.chatReadAt ?? me.joinedAt },
      },
    }),
    db.message.findMany({
      where: { groupId: loaded.group.id, toMembershipId: loaded.me.membershipId, readAt: null, deletedAt: null },
      select: { membershipId: true },
    }),
  ]);
  const from = new Map<string, number>();
  for (const m of direct) from.set(m.membershipId, (from.get(m.membershipId) ?? 0) + 1);
  return { group, from };
}

export async function unreadCount(loaded: LoadedGroup) {
  const { group, from } = await unreadByChat(loaded);
  return [...from.values()].reduce((a, b) => a + b, group);
}

/** The newest message of the group chat and of each of my private chats, for the chat list. */
export async function lastByChat(loaded: LoadedGroup) {
  const me = loaded.me.membershipId;
  const groupId = loaded.group.id;
  const [group, direct] = await Promise.all([
    db.message.findFirst({ where: { groupId, toMembershipId: null }, orderBy: { createdAt: "desc" } }),
    // Only private messages I sent or was sent. Nobody else's are ever read here.
    db.message.findMany({
      where: { groupId, OR: [{ membershipId: me, toMembershipId: { not: null } }, { toMembershipId: me }] },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
  ]);
  const short = (m: { createdAt: Date; deletedAt: Date | null; bodyEnc: string; membershipId: string }) => ({
    at: m.createdAt,
    mine: m.membershipId === me,
    text: m.deletedAt ? null : loaded.cipher.dec("message", m.bodyEnc),
  });
  const people = new Map<string, ReturnType<typeof short>>();
  for (const m of direct) {
    const other = m.membershipId === me ? m.toMembershipId! : m.membershipId;
    if (!people.has(other)) people.set(other, short(m));
  }
  return { group: group ? short(group) : null, people };
}
