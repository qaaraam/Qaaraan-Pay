import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Group encryption (privacy Level 1).
 * - Each group has its own random 256-bit key.
 * - That key is stored locked ("wrapped") with the master key, QP_MASTER_KEY, which lives
 *   only in the server's settings, never in the database.
 * - Each value is sealed with AES-256-GCM and tied to its group and field, so a value
 *   copied into another group or field will not open.
 */

const VERSION = "v1";

function masterKey(): Buffer {
  const raw = process.env.QP_MASTER_KEY;
  if (!raw) throw new Error("QP_MASTER_KEY is not set. Group data cannot be opened without it.");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("QP_MASTER_KEY must be 32 random bytes in base64.");
  return key;
}

export function masterKeyIsSet(): boolean {
  try {
    masterKey();
    return true;
  } catch {
    return false;
  }
}

function seal(key: Buffer, plaintext: string, context: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

function open(key: Buffer, sealed: string, context: string): string {
  const [version, iv, tag, body] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || body === undefined) throw new Error("Unreadable encrypted value.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

/** A new group key, returned with its locked copy for the database. */
export function newGroupKey(groupId: string): { key: Buffer; wrapped: string } {
  const key = randomBytes(32);
  return { key, wrapped: seal(masterKey(), key.toString("base64"), `group-key:${groupId}`) };
}

export function unwrapGroupKey(groupId: string, wrapped: string): Buffer {
  return Buffer.from(open(masterKey(), wrapped, `group-key:${groupId}`), "base64");
}

/** Seals and opens one field of one group's data. */
export function groupCipher(groupId: string, key: Buffer) {
  return {
    enc: (field: string, value: string) => seal(key, value, `${groupId}:${field}`),
    dec: (field: string, value: string) => open(key, value, `${groupId}:${field}`),
  };
}
export type GroupCipher = ReturnType<typeof groupCipher>;

export function newInviteToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
