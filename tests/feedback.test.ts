import { afterAll, describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { closeAccount, exportMyData } from "@/lib/data-rights";
import type { Viewer } from "@/lib/dal";
import { db } from "@/lib/db";
import { cleanPage, listFeedback, sendFeedback, setFeedbackDone } from "@/lib/feedback";

const run = `fb${Date.now()}`;
const PASSWORD = "lantern meadow copper 7719";

async function person(name: string, role: Viewer["role"] = "USER"): Promise<Viewer> {
  const user = await db.user.create({ data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, platformRole: role } });
  await db.account.create({ data: { id: `acc-${name}-${run}`, accountId: user.id, providerId: "credential", userId: user.id, password: await hashPassword(PASSWORD) } });
  return { id: user.id, email: user.email, name, role, twoFactorEnabled: true };
}
afterAll(() => db.$disconnect());

describe("feedback", () => {
  it("keeps the kind of page but never which group", () => {
    const id = "0b9f6c1e-1111-4222-8333-444455556666";
    expect(cleanPage(`/groups/${id}?view=statement`)).toBe("/groups?view=statement");
    expect(cleanPage(`/groups/${id}`)).toBe("/groups");
    expect(cleanPage("/account")).toBe("/account");
    for (const bad of ["https://evil.example", "//evil.example", "/a?token=x", "<b>", ""]) expect(cleanPage(bad)).toBe("");
  });

  it("goes to staff who may read it, and can be marked as done", async () => {
    const amina = await person("Amina");
    const support = await person("Sahra", "SUPPORT");
    const text = `The code was hard to find ${run}`;
    await sendFeedback(amina, { kind: "CONFUSING", text, from: "/account" });
    const mine = (await listFeedback(support, false, 1)).rows.find((r) => r.text === text)!;
    expect(mine).toMatchObject({ kind: "CONFUSING", page: "/account", user: { email: amina.email } });
    await expect(listFeedback(amina, false, 1)).rejects.toThrow("Not allowed");
    await expect(setFeedbackDone(amina, mine.id, true)).rejects.toThrow("Not allowed");
    await setFeedbackDone(support, mine.id, true);
    expect((await listFeedback(support, false, 1)).rows.some((r) => r.id === mine.id)).toBe(false);
    expect((await listFeedback(support, true, 1)).rows.some((r) => r.id === mine.id)).toBe(true);
  });

  it("refuses empty, too long, unknown and too many messages", async () => {
    const ali = await person("Ali");
    const ok = { kind: "IDEA", text: "A good idea", from: "" };
    await expect(sendFeedback(ali, { ...ok, text: "  a " })).rejects.toThrow("Write a little more");
    await expect(sendFeedback(ali, { ...ok, text: "x".repeat(1001) })).rejects.toThrow("at most 1000");
    await expect(sendFeedback(ali, { ...ok, kind: "OTHER" })).rejects.toThrow("Choose what");
    for (let i = 0; i < 10; i++) await sendFeedback(ali, ok);
    await expect(sendFeedback(ali, ok)).rejects.toThrow("Wait an hour");
  });

  it("is in the person's data download and is deleted when they close their account", async () => {
    const idil = await person("Idil");
    await sendFeedback(idil, { kind: "PRAISE", text: "I like the statement", from: "" });
    expect((await exportMyData(idil)).feedbackYouSent).toMatchObject([{ kind: "praise", text: "I like the statement" }]);
    await closeAccount(idil, { password: PASSWORD, typed: "CLOSE" });
    expect(await db.feedback.count({ where: { userId: idil.id } })).toBe(0);
  });
});
