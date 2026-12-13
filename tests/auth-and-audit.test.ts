import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { setLocked, setRole, listAccounts } from "@/lib/staff";
import type { Viewer } from "@/lib/dal";
import { TERMS_VERSION } from "@/lib/legal";

const PASSWORD = "correct horse battery 42";
const run = `t${Date.now()}`;
const email = (n: string) => `${n}-${run}@example.test`;
const headers = () => new Headers({ "x-forwarded-for": "203.0.113.9" });

async function signUp(name: string) {
  await auth.api.signUpEmail({ body: { name, email: email(name), password: PASSWORD, termsVersion: TERMS_VERSION }, headers: headers() });
  const user = await db.user.update({ where: { email: email(name) }, data: { emailVerified: true } });
  return user;
}

async function signIn(name: string) {
  return auth.api.signInEmail({ body: { email: email(name), password: PASSWORD }, headers: headers() });
}

afterAll(async () => {
  await db.$disconnect();
});

describe("sign-up and sign-in", () => {
  it("refuses short passwords", async () => {
    await expect(
      auth.api.signUpEmail({ body: { name: "Short", email: email("short"), password: "abc12345" }, headers: headers() }),
    ).rejects.toThrow();
  });

  it("does not sign in before the email is confirmed", async () => {
    await auth.api.signUpEmail({ body: { name: "Unconfirmed", email: email("unconfirmed"), password: PASSWORD, termsVersion: TERMS_VERSION }, headers: headers() });
    await expect(signIn("unconfirmed")).rejects.toThrow();
  });

  it("ignores a role sent in the sign-up form", async () => {
    await auth.api.signUpEmail({
      body: { name: "Sneaky", email: email("sneaky"), password: PASSWORD, termsVersion: TERMS_VERSION, platformRole: "SUPER_ADMIN" } as never,
      headers: headers(),
    }).catch(() => undefined);
    const user = await db.user.findUnique({ where: { email: email("sneaky") } });
    expect(user).not.toBeNull();
    expect(user!.platformRole).toBe("USER");
  });

  it("refuses sign-up without agreeing to the current terms, and records the version agreed", async () => {
    for (const termsVersion of [undefined, "2020-01-01"]) {
      await expect(
        auth.api.signUpEmail({ body: { name: "No Terms", email: email("noterms"), password: PASSWORD, termsVersion } as never, headers: headers() }),
      ).rejects.toThrow(/terms/);
    }
    expect(await db.user.findUnique({ where: { email: email("noterms") } })).toBeNull();
    await signUp("agreed");
    expect((await db.user.findUniqueOrThrow({ where: { email: email("agreed") } })).termsVersion).toBe(TERMS_VERSION);
  });

  it("signs in a confirmed user and writes it to the access log", async () => {
    const user = await signUp("amina");
    const result = await signIn("amina");
    expect(result.user?.id).toBe(user.id);
    const entry = await db.auditLog.findFirst({ where: { actorId: user.id, action: "auth.sign_in" } });
    expect(entry?.ipAddress).toBe("203.0.113.9");
    expect(await db.auditLog.count({ where: { actorId: user.id, action: "auth.sign_up" } })).toBe(1);
  });

  it("logs a wrong password without the email address", async () => {
    const before = await db.auditLog.count({ where: { action: "auth.sign_in_failed" } });
    await expect(auth.api.signInEmail({ body: { email: email("amina"), password: "wrong password 123" }, headers: headers() })).rejects.toThrow();
    const rows = await db.auditLog.findMany({ where: { action: "auth.sign_in_failed" }, orderBy: { at: "desc" }, take: 1 });
    expect(await db.auditLog.count({ where: { action: "auth.sign_in_failed" } })).toBe(before + 1);
    expect(JSON.stringify(rows[0])).not.toContain("amina");
  });
});

describe("locking", () => {
  it("a locked account cannot sign in and loses its sessions", async () => {
    const boss = await signUp("boss");
    await db.user.update({ where: { id: boss.id }, data: { platformRole: "SUPER_ADMIN", twoFactorEnabled: true } });
    const target = await signUp("musa");
    await signIn("musa");
    expect(await db.session.count({ where: { userId: target.id } })).toBeGreaterThan(0);

    const viewer: Viewer = { id: boss.id, email: boss.email, name: boss.name, role: "SUPER_ADMIN", twoFactorEnabled: true };
    await setLocked(viewer, target.id, true, "Testing the lock");
    expect(await db.session.count({ where: { userId: target.id } })).toBe(0);
    await expect(signIn("musa")).rejects.toThrow();
    expect(await db.auditLog.count({ where: { targetId: target.id, action: "staff.locked_account" } })).toBe(1);
    expect(await db.auditLog.count({ where: { actorId: target.id, action: "auth.sign_in_blocked_locked" } })).toBeGreaterThan(0);

    await setLocked(viewer, target.id, false, "");
    await expect(signIn("musa")).resolves.toBeTruthy();
  });

  it("a lock needs a reason", async () => {
    const boss = await db.user.findUniqueOrThrow({ where: { email: email("boss") } });
    const target = await signUp("noreason");
    const viewer: Viewer = { id: boss.id, email: boss.email, name: boss.name, role: "SUPER_ADMIN", twoFactorEnabled: true };
    await expect(setLocked(viewer, target.id, true, "")).rejects.toThrow("reason");
  });

  it("support cannot lock, and role changes are logged", async () => {
    const boss = await db.user.findUniqueOrThrow({ where: { email: email("boss") } });
    const helper = await signUp("helper");
    const viewer: Viewer = { id: boss.id, email: boss.email, name: boss.name, role: "SUPER_ADMIN", twoFactorEnabled: true };
    await setRole(viewer, helper.id, "SUPPORT");
    const support: Viewer = { id: helper.id, email: helper.email, name: helper.name, role: "SUPPORT", twoFactorEnabled: true };
    const amina = await db.user.findUniqueOrThrow({ where: { email: email("amina") } });
    await expect(setLocked(support, amina.id, true, "Should not work")).rejects.toThrow();
    const log = await db.auditLog.findFirst({ where: { targetId: helper.id, action: "staff.changed_role" } });
    expect(log?.detail).toEqual({ from: "USER", to: "SUPPORT" });
    const list = await listAccounts(support, email("amina"), 1);
    expect(list.rows).toHaveLength(1);
    expect(Object.keys(list.rows[0]!)).not.toContain("name");
  });
});

describe("the access log", () => {
  it("cannot be changed or deleted, even by the app", async () => {
    const row = await db.auditLog.findFirstOrThrow();
    await expect(db.auditLog.update({ where: { id: row.id }, data: { action: "changed" } })).rejects.toThrow(/append-only/);
    await expect(db.auditLog.delete({ where: { id: row.id } })).rejects.toThrow(/append-only/);
    await expect(db.$executeRawUnsafe('TRUNCATE "audit_log"')).rejects.toThrow(/append-only/);
  });
});
