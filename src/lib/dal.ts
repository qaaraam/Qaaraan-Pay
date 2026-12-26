import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { emailOff } from "@/lib/config";
import { db } from "@/lib/db";
import { allowed, type Permission, type PlatformRole } from "@/lib/roles";

/**
 * Data access layer: the only place pages and actions learn who is signed in.
 * Every check reads the database, so a lock or role change applies at once.
 */
export type Viewer = {
  id: string;
  email: string;
  name: string;
  role: PlatformRole;
  /// Only when role is CUSTOM: the role the super admin made, read fresh each time.
  customRole?: { name: string; permissions: string[] } | null;
  twoFactorEnabled: boolean;
  /// A small photo as a data: URL, or null. Set from /account. Optional so existing
  /// test fixtures that build a Viewer by hand don't need updating for this field.
  image?: string | null;
};

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, platformRole: true, staffRole: { select: { name: true, permissions: true } }, twoFactorEnabled: true, lockedAt: true, emailVerified: true, image: true },
  });
  if (!user || user.lockedAt || (!user.emailVerified && !emailOff)) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.platformRole,
    customRole: user.staffRole,
    twoFactorEnabled: !!user.twoFactorEnabled,
    image: user.image,
  };
});

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  return viewer;
}

/**
 * Staff screens. Anyone without the permission gets a plain "not found", so the staff
 * area is not even confirmed to exist. Staff must have two-step login on (Dahir, 26 Dec 2026):
 * without it every staff page and action sends them to switch it on.
 */
export async function requireStaff(permission: Permission): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!allowed(viewer, permission)) notFound();
  if (!viewer.twoFactorEnabled) redirect("/account/security?required=staff&next=/staff");
  return viewer;
}
