import "server-only";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";

/**
 * The profile photo. Kept small (resized to a square in the browser before it is sent) and
 * stored as a data: URL in the user's own `image` column, so no new storage is needed and
 * nothing here is encrypted: a profile photo is not group data.
 */

export const MAX_AVATAR_BYTES = 300 * 1024;

function sniffImageType(bytes: Buffer): "image/jpeg" | "image/png" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

/** Sets the viewer's profile photo. `dataUrl` must be a small JPEG or PNG the browser already made. */
export async function setAvatar(viewer: Viewer, dataUrl: string) {
  const m = /^data:(image\/jpeg|image\/png);base64,([a-zA-Z0-9+/]+=*)$/.exec(dataUrl.trim());
  if (!m) throw new GroupError("Choose a photo (JPG or PNG).");
  const bytes = Buffer.from(m[2]!, "base64");
  if (!bytes.length) throw new GroupError("Choose a photo (JPG or PNG).");
  if (bytes.length > MAX_AVATAR_BYTES) throw new GroupError("That photo is too big. Choose a smaller one.");
  const type = sniffImageType(bytes);
  if (!type || type !== m[1]) throw new GroupError("Choose a photo (JPG or PNG).");
  await db.user.update({ where: { id: viewer.id }, data: { image: dataUrl.trim() } });
  await audit({ action: "profile.photo_changed", actorId: viewer.id, targetType: "user", targetId: viewer.id });
}

export async function removeAvatar(viewer: Viewer) {
  await db.user.update({ where: { id: viewer.id }, data: { image: null } });
  await audit({ action: "profile.photo_removed", actorId: viewer.id, targetType: "user", targetId: viewer.id });
}
