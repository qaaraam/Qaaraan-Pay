import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { can, type PlatformRole } from "@/lib/roles";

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
  lockedAt: true,
  lockedReason: true,
} as const;

export async function listAccounts(viewer: Viewer, search: string, page: number) {
  if (!can(viewer.role, "accounts.list")) throw new StaffError("Not allowed.");
  const take = 25;
  const where = search ? { email: { contains: search, mode: "insensitive" as const } } : {};
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, select: ACCOUNT_FIELDS, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take }),
    db.user.count({ where }),
  ]);
  await audit({ action: "staff.viewed_accounts", actorId: viewer.id, detail: { page, searched: !!search } });
  return { rows, total, pages: Math.max(1, Math.ceil(total / take)) };
}

/** Who may lock whom: nobody locks themselves; only a super admin locks staff. */
export function canLock(viewer: Pick<Viewer, "id" | "role">, target: { id: string; platformRole: PlatformRole }) {
  if (!can(viewer.role, "accounts.lock") || viewer.id === target.id) return false;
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

export function canChangeRole(viewer: Pick<Viewer, "id" | "role">, target: { id: string; platformRole: PlatformRole }) {
  return can(viewer.role, "staff.manage") && viewer.id !== target.id && target.platformRole !== "SUPER_ADMIN";
}

export async function setRole(viewer: Viewer, targetId: string, role: "ADMIN" | "SUPPORT" | "USER") {
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, platformRole: true } });
  if (!target || !canChangeRole(viewer, target)) throw new StaffError("You cannot change this account's role.");
  if (target.platformRole === role) return;
  await db.user.update({ where: { id: targetId }, data: { platformRole: role } });
  // A changed role starts a fresh sign-in, so old screens cannot keep old powers.
  await db.session.deleteMany({ where: { userId: targetId } });
  await audit({
    action: "staff.changed_role",
    actorId: viewer.id,
    targetType: "user",
    targetId,
    detail: { from: target.platformRole, to: role },
  });
}

export async function listAudit(viewer: Viewer, page: number) {
  if (!can(viewer.role, "audit.view")) throw new StaffError("Not allowed.");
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
