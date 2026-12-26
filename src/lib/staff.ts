import "server-only";
import Stripe from "stripe";
import { audit } from "@/lib/audit";
import { eraseAccount } from "@/lib/data-rights";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { emailOff } from "@/lib/config";
import { allowed, cleanPermissions, PLATFORM_ROLES, ROLE_LABEL, type PlatformRole, type RoleHolder } from "@/lib/roles";
import { groupPlaces, leadsOthers } from "@/lib/staff-billing";

/**
 * Staff tools. These return account and security facts only, never group data.
 * Each function takes the checked viewer and checks the permission again itself.
 */

export class StaffError extends Error {}

const ACCOUNT_FIELDS = {
  id: true,
  email: true,
  createdAt: true,
  emailVerified: true,
  twoFactorEnabled: true,
  platformRole: true,
  staffRole: { select: { name: true } },
  lockedAt: true,
  lockedReason: true,
} as const;

const OPEN = { NOT: { email: { endsWith: "@closed.invalid" } } };

/** Which accounts to show: a built-in role, "custom:<id>" for one the super admin made, a place in a group, or locked. */
export type AccountFilter = "all" | "super" | "admin" | "support" | "heads" | "members" | "locked" | `custom:${string}`;

/** Every filter with how many accounts it holds. Closed accounts are in none of them. */
async function accountFilters() {
  const [{ heads, members }, roles, open] = await Promise.all([
    groupPlaces(),
    db.staffRole.findMany({ select: { id: true, name: true }, orderBy: { createdAt: "asc" } }),
    db.user.findMany({ where: OPEN, select: { id: true, platformRole: true, staffRoleId: true, lockedAt: true } }),
  ]);
  // ponytail: reads every account's role each time; count in SQL past a few thousand accounts.
  const pick = (id: AccountFilter, label: string, keep: (u: (typeof open)[number]) => boolean) => {
    const ids = open.filter(keep).map((u) => u.id);
    return { id, label, ids, count: ids.length };
  };
  return {
    heads,
    members,
    list: [
      pick("all", "All", () => true),
      pick("super", ROLE_LABEL.SUPER_ADMIN, (u) => u.platformRole === "SUPER_ADMIN"),
      pick("admin", ROLE_LABEL.ADMIN, (u) => u.platformRole === "ADMIN"),
      pick("support", ROLE_LABEL.SUPPORT, (u) => u.platformRole === "SUPPORT"),
      ...roles.map((r) => pick(`custom:${r.id}`, r.name, (u) => u.staffRoleId === r.id)),
      pick("heads", "Group heads", (u) => heads.has(u.id)),
      pick("members", "Members", (u) => members.has(u.id)),
      pick("locked", "Locked", (u) => !!u.lockedAt),
    ],
  };
}

export async function listAccounts(viewer: Viewer, search: string, page: number, show = "all") {
  if (!allowed(viewer, "accounts.list")) throw new StaffError("Not allowed.");
  const take = 25;
  const { heads, members, list } = await accountFilters();
  const filter = list.find((f) => f.id === show) ?? list[0]!;
  const where = {
    ...OPEN,
    ...(search ? { email: { contains: search, mode: "insensitive" as const } } : {}),
    ...(filter.id === "all" ? {} : { id: { in: filter.ids } }),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, select: ACCOUNT_FIELDS, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take }),
    db.user.count({ where }),
  ]);
  await audit({ action: "staff.viewed_accounts", actorId: viewer.id, detail: { page, filter: filter.label, searched: !!search } });
  return { rows: rows.map((r) => ({ ...r, head: heads.has(r.id), member: members.has(r.id) })), filter: filter.id, filters: list.map(({ id, label, count }) => ({ id, label, count })), total, pages: Math.max(1, Math.ceil(total / take)) };
}

export async function accountTotals(viewer: Viewer) {
  if (!allowed(viewer, "accounts.list")) throw new StaffError("Not allowed.");
  const [all, locked, staff] = await Promise.all([
    db.user.count({ where: OPEN }),
    db.user.count({ where: { ...OPEN, lockedAt: { not: null } } }),
    db.user.count({ where: { platformRole: { not: "USER" } } }),
  ]);
  return { all, locked, staff };
}

/** Who may lock whom: nobody locks themselves; only a super admin locks staff. */
export function canLock(viewer: RoleHolder & { id: string }, target: { id: string; platformRole: PlatformRole }) {
  if (!allowed(viewer, "accounts.lock") || viewer.id === target.id) return false;
  if (target.platformRole === "SUPER_ADMIN") return false;
  if (target.platformRole !== "USER") return viewer.role === "SUPER_ADMIN";
  return true;
}

export async function setLocked(viewer: Viewer, targetId: string, locked: boolean, reason: string) {
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, platformRole: true } });
  if (!target || !canLock(viewer, target)) throw new StaffError("You cannot change this account.");
  if (locked && reason.trim().length < 5) throw new StaffError("Write a reason of at least 5 characters.");
  await db.$transaction([
    db.user.update({
      where: { id: targetId },
      data: locked ? { lockedAt: new Date(), lockedReason: reason.trim() } : { lockedAt: null, lockedReason: null },
    }),
    // Locking signs the person out everywhere at once.
    ...(locked ? [db.session.deleteMany({ where: { userId: targetId } })] : []),
  ]);
  await audit({
    action: locked ? "staff.locked_account" : "staff.unlocked_account",
    actorId: viewer.id,
    targetType: "user",
    targetId,
    detail: locked ? { reason: reason.trim().slice(0, 200) } : undefined,
  });
}

export const DELETE_WORD = "DELETE";

/** Staff, and yourself, are never deleted here: a staff role has to be taken away first. */
export function canDelete(viewer: RoleHolder & { id: string }, target: { id: string; platformRole: PlatformRole }) {
  return allowed(viewer, "accounts.delete") && viewer.id !== target.id && target.platformRole === "USER";
}

/**
 * Deletes a person's account for good, the same way as when they close it themselves: their details,
 * messages and proof photos go, their £1 a month stops, and their past payments stay in the group's
 * statement as "Former member", so nobody's totals change.
 */
export async function deleteAccount(viewer: Viewer, targetId: string, input: { typed: string; reason: string }) {
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, email: true, platformRole: true } });
  if (!target || !canDelete(viewer, target) || target.email.endsWith("@closed.invalid")) throw new StaffError("You cannot delete this account.");
  if (input.typed.trim().toUpperCase() !== DELETE_WORD) throw new StaffError(`Type ${DELETE_WORD} to confirm.`);
  const reason = input.reason.trim().replace(/\s+/g, " ").slice(0, 200);
  if (reason.length < 5) throw new StaffError("Write a reason of at least 5 characters.");
  if (await leadsOthers(targetId)) throw new StaffError("They run a group with other people in it. Open that group and make another member the group head first.");
  try {
    await eraseAccount(target, {
      reason: "Deleted by Qaaraan Pay",
      email: "Qaaraan Pay has closed your account and removed your personal details. Any £1 a month has stopped. Your past payments stay in your group's statement as \"Former member\", so the group's totals stay right.\n\nIf you think this is a mistake, reply to this email.\n\nQaaraan Pay",
    });
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeError)) throw error;
    console.error(`[stripe] staff delete failed: ${error.message}`);
    throw new StaffError("Stripe did not answer, so the account is not deleted. Press the button again in a minute.");
  }
  await audit({ action: "staff.account_deleted", actorId: viewer.id, targetType: "user", targetId, detail: { reason } });
}

export function canChangeRole(viewer: RoleHolder & { id: string }, target: { id: string; platformRole: PlatformRole }) {
  return allowed(viewer, "staff.manage") && viewer.id !== target.id && target.platformRole !== "SUPER_ADMIN";
}

/** `role` is a built-in role, or CUSTOM with the id of a role the super admin made. */
export async function setRole(viewer: Viewer, targetId: string, role: "ADMIN" | "SUPPORT" | "USER" | "CUSTOM", customId: string | null = null) {
  const target = await db.user.findUnique({
    where: { id: targetId },
    select: { id: true, platformRole: true, staffRoleId: true, staffRole: { select: { name: true } } },
  });
  if (!target || !canChangeRole(viewer, target)) throw new StaffError("You cannot change this account's role.");
  const custom = role === "CUSTOM" ? await db.staffRole.findUnique({ where: { id: customId ?? "" } }) : null;
  if (role === "CUSTOM" && !custom) throw new StaffError("Choose a role.");
  if (target.platformRole === role && target.staffRoleId === (custom?.id ?? null)) return;
  await db.user.update({ where: { id: targetId }, data: { platformRole: role, staffRoleId: custom?.id ?? null } });
  // A changed role starts a fresh sign-in, so old screens cannot keep old powers.
  await db.session.deleteMany({ where: { userId: targetId } });
  await audit({
    action: "staff.changed_role",
    actorId: viewer.id,
    targetType: "user",
    targetId,
    detail: { from: target.staffRole?.name ?? target.platformRole, to: custom?.name ?? role },
  });
}

/** Gives a role to someone by email. They need an account with a confirmed email, so nobody can wait on another person's address. */
export async function giveRoleByEmail(viewer: Viewer, email: string, role: "ADMIN" | "SUPPORT" | "CUSTOM", customId: string | null = null) {
  if (!allowed(viewer, "staff.manage")) throw new StaffError("Not allowed.");
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true, emailVerified: true, lockedAt: true, platformRole: true } });
  if (!user) throw new StaffError("No account with that email. Ask them to create an account first, then try again.");
  if (user.id === viewer.id) throw new StaffError("You cannot change your own role.");
  if (user.platformRole === "SUPER_ADMIN") throw new StaffError("That person is a super admin. Their role is only changed from the computer.");
  if (!user.emailVerified && !emailOff) throw new StaffError("They have not confirmed their email yet. Ask them to open the link in the email first.");
  if (user.lockedAt) throw new StaffError("That account is locked. Unlock it first.");
  await setRole(viewer, user.id, role, customId);
}

/** Everyone with a staff role, and every role with how many people have it. */
export async function staffTeam(viewer: Viewer) {
  if (!allowed(viewer, "staff.manage")) throw new StaffError("Not allowed.");
  const [people, roles] = await Promise.all([
    db.user.findMany({
      where: { platformRole: { not: "USER" } },
      select: { ...ACCOUNT_FIELDS, staffRoleId: true },
      orderBy: [{ platformRole: "asc" }, { email: "asc" }],
    }),
    db.staffRole.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { users: true } } } }),
  ]);
  return { people, roles };
}

// ---------- roles the super admin makes ----------

export async function saveCustomRole(viewer: Viewer, roleId: string | null, input: { name: string; permissions: string[] }) {
  if (!allowed(viewer, "staff.manage")) throw new StaffError("Not allowed.");
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 30) throw new StaffError("The role name needs 3 to 30 characters.");
  const permissions = cleanPermissions(input.permissions);
  if (!permissions.length) throw new StaffError("Tick at least one thing this role can do.");
  const builtIn = [...PLATFORM_ROLES.map((r) => ROLE_LABEL[r]), "Odayga", "Member", "Group head"].some((l) => l.toLowerCase() === name.toLowerCase());
  const same = await db.staffRole.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(roleId ? { id: { not: roleId } } : {}) } });
  if (builtIn || same) throw new StaffError("There is already a role with that name.");
  const isNew = !roleId;
  if (roleId) {
    const saved = await db.staffRole.updateMany({ where: { id: roleId }, data: { name, permissions } });
    if (!saved.count) throw new StaffError("That role was not found.");
  } else {
    roleId = (await db.staffRole.create({ data: { name, permissions } })).id;
  }
  // Permissions are read fresh on every page, so a change works at once for everyone with the role.
  await audit({
    action: isNew ? "staff.role_created" : "staff.role_updated",
    actorId: viewer.id,
    targetType: "staff_role",
    targetId: roleId,
    detail: { name, permissions: permissions.join(", ") },
  });
  return roleId;
}

export async function deleteCustomRole(viewer: Viewer, roleId: string) {
  if (!allowed(viewer, "staff.manage")) throw new StaffError("Not allowed.");
  const role = await db.staffRole.findUnique({ where: { id: roleId }, include: { _count: { select: { users: true } } } });
  if (!role) throw new StaffError("That role was not found.");
  if (role._count.users) throw new StaffError("Someone still has this role. Give them another role first.");
  await db.staffRole.delete({ where: { id: roleId } });
  await audit({ action: "staff.role_deleted", actorId: viewer.id, targetType: "staff_role", targetId: roleId, detail: { name: role.name } });
}

/** The last few things staff did, for the staff home page. Looking at a page is left out. */
export async function recentStaffActions(viewer: Viewer) {
  if (!allowed(viewer, "audit.view")) throw new StaffError("Not allowed.");
  const rows = await db.auditLog.findMany({
    where: { action: { startsWith: "staff." }, NOT: { action: { startsWith: "staff.viewed_" } } },
    orderBy: { at: "desc" },
    take: 6,
    select: { id: true, at: true, action: true, actorId: true },
  });
  const users = await db.user.findMany({ where: { id: { in: rows.flatMap((r) => r.actorId ?? []) } }, select: { id: true, email: true } });
  return rows.map((r) => ({ ...r, actorEmail: users.find((u) => u.id === r.actorId)?.email ?? "deleted account" }));
}

export async function listAudit(viewer: Viewer, page: number) {
  if (!allowed(viewer, "audit.view")) throw new StaffError("Not allowed.");
  const take = 50;
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ orderBy: { at: "desc" }, take, skip: (page - 1) * take }),
    db.auditLog.count(),
  ]);
  const ids = [...new Set(rows.flatMap((r) => [r.actorId, r.targetId]).filter((x): x is string => !!x))];
  const users = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true } });
  const emailOf = new Map(users.map((u) => [u.id, u.email]));
  await audit({ action: "staff.viewed_audit_log", actorId: viewer.id, detail: { page } });
  return {
    rows: rows.map((r) => ({
      ...r,
      actorEmail: r.actorId ? (emailOf.get(r.actorId) ?? null) : null,
      targetEmail: r.targetId ? (emailOf.get(r.targetId) ?? null) : null,
    })),
    total,
    pages: Math.max(1, Math.ceil(total / take)),
  };
}
