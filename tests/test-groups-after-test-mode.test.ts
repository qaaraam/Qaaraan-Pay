import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { isTestWrapped, newGroupKey, unwrapGroupKey } from "@/lib/crypto";
import { createGroup, loadGroup, myGroups } from "@/lib/groups";

// 26 Dec 2026: turning test mode off made groups opened in test mode crash the Account page.
const run = `t${Date.now()}`;

afterAll(async () => {
  await db.$disconnect();
});

/** Runs fn as if the site were in test mode without QP_MASTER_KEY. */
async function inTestModeWithoutMasterKey<T>(fn: () => Promise<T> | T): Promise<T> {
  const saved = { skip: process.env.QP_SKIP_EMAIL_VERIFICATION, master: process.env.QP_MASTER_KEY };
  process.env.QP_SKIP_EMAIL_VERIFICATION = "1";
  delete process.env.QP_MASTER_KEY;
  try {
    return await fn();
  } finally {
    if (saved.skip === undefined) delete process.env.QP_SKIP_EMAIL_VERIFICATION;
    else process.env.QP_SKIP_EMAIL_VERIFICATION = saved.skip;
    process.env.QP_MASTER_KEY = saved.master;
  }
}

describe("groups made in test mode, after test mode is switched off", () => {
  it("still opens a group key locked with the test-mode key", async () => {
    const id = "33333333-3333-3333-3333-333333333333";
    const { key, wrapped } = await inTestModeWithoutMasterKey(() => newGroupKey(id));
    expect(isTestWrapped(wrapped)).toBe(true);
    expect(process.env.QP_SKIP_EMAIL_VERIFICATION).not.toBe("1");
    expect(unwrapGroupKey(id, wrapped).equals(key)).toBe(true);
  });

  it("opens the group on the account and group pages, and moves it to the master key", async () => {
    const user = await db.user.create({ data: { id: `odayga-${run}`, name: "Hodan", email: `odayga-${run}@example.test`, emailVerified: true, twoFactorEnabled: true } });
    const viewer: Viewer = { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
    const groupId = await inTestModeWithoutMasterKey(() => createGroup(viewer, { name: "Test group", purpose: "Made in test mode", goal: "" }));
    const before = await db.group.findUniqueOrThrow({ where: { id: groupId } });
    expect(isTestWrapped(before.wrappedKey)).toBe(true);

    const groups = await myGroups(viewer);
    expect(groups.find((g) => g.id === groupId)?.name).toBe("Test group");
    const after = await db.group.findUniqueOrThrow({ where: { id: groupId } });
    expect(isTestWrapped(after.wrappedKey)).toBe(false);

    const loaded = await loadGroup(viewer, groupId);
    expect(loaded?.group.name).toBe("Test group");
  });
});
