import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";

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

/**
 * Test mode only (QP_SKIP_EMAIL_VERIFICATION=1) and only while QP_MASTER_KEY is not set:
 * a key derived from the login secret. Groups locked this way are marked "test:" and keep
 * opening after QP_MASTER_KEY is added. If the login secret changes, they can no longer be opened.
 */
function testModeKey(): Buffer | null {
  if (process.env.QP_SKIP_EMAIL_VERIFICATION !== "1") return null;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  return Buffer.from(hkdfSync("sha256", secret, "qaaraan-pay", "group-master-key-test-mode", 32));
}

const TEST_PREFIX = "test:";

/**
 * Opens groups that were locked with the test-mode key, whether test mode is still on or not.
 * Turning test mode off must not lock people out of groups made while it was on (26 Dec 2026).
 * New groups are never locked this way once test mode is off: see testModeKey and newGroupKey.
 */
function testOpeningKey(): Buffer | null {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  return Buffer.from(hkdfSync("sha256", secret, "qaaraan-pay", "group-master-key-test-mode", 32));
}

export const isTestWrapped = (wrapped: string) => wrapped.startsWith(TEST_PREFIX);

/** The group key locked again with QP_MASTER_KEY, or null while that key is not set. */
export function rewrapWithMaster(groupId: string, key: Buffer): string | null {
  if (!masterKeyIsSet()) return null;
  return seal(masterKey(), key.toString("base64"), `group-key:${groupId}`);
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

function sealBytes(key: Buffer, data: Buffer, context: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([Buffer.from([1]), iv, cipher.getAuthTag(), body]);
}

function openBytes(key: Buffer, sealed: Buffer, context: string): Buffer {
  if (sealed[0] !== 1 || sealed.length < 29) throw new Error("Unreadable encrypted file.");
  const decipher = createDecipheriv("aes-256-gcm", key, sealed.subarray(1, 13));
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(sealed.subarray(13, 29));
  return Buffer.concat([decipher.update(sealed.subarray(29)), decipher.final()]);
}

/** A new group key, returned with its locked copy for the database. */
export function newGroupKey(groupId: string): { key: Buffer; wrapped: string } {
  const key = randomBytes(32);
  const value = key.toString("base64");
  const context = `group-key:${groupId}`;
  if (!masterKeyIsSet()) {
    const test = testModeKey();
    if (test) return { key, wrapped: TEST_PREFIX + seal(test, value, context) };
  }
  return { key, wrapped: seal(masterKey(), value, context) };
}

export function unwrapGroupKey(groupId: string, wrapped: string): Buffer {
  const context = `group-key:${groupId}`;
  if (wrapped.startsWith(TEST_PREFIX)) {
    const test = testOpeningKey();
    if (!test) throw new Error("This group was made in test mode, and BETTER_AUTH_SECRET is not set.");
    return Buffer.from(open(test, wrapped.slice(TEST_PREFIX.length), context), "base64");
  }
  return Buffer.from(open(masterKey(), wrapped, context), "base64");
}

/** "master", "test mode" or "none": which key new groups are locked with. */
export function groupKeySource(): "master" | "test mode" | "none" {
  if (masterKeyIsSet()) return "master";
  return testModeKey() ? "test mode" : "none";
}

/** Seals and opens one field of one group's data. */
export function groupCipher(groupId: string, key: Buffer) {
  return {
    enc: (field: string, value: string) => seal(key, value, `${groupId}:${field}`),
    dec: (field: string, value: string) => open(key, value, `${groupId}:${field}`),
    encBytes: (field: string, data: Buffer) => sealBytes(key, data, `${groupId}:${field}`),
    decBytes: (field: string, data: Buffer) => openBytes(key, data, `${groupId}:${field}`),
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
