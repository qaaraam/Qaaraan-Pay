import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { PER_MINUTE, deleteMessage, editMessage, markRead, postMessage, readChat, unreadCount } from "@/lib/chat";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { billingStatus } from "@/lib/staff-billing";

const run = `c${Date.now()}`;

async function person(name: string, role: "USER" | "SUPPORT" = "USER"): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true, platformRole: role },
  });
  return { id: user.id, email: user.email, name: user.name, role, twoFactorEnabled: true };
}

let odayga: Viewer, amina: Viewer, musa: Viewer, outsider: Viewer;
let groupId: string;
const load = async (v: Viewer) => (await loadGroup(v, groupId))!;

beforeAll(async () => {
  odayga = await person("Hodan");
  amina = await person("Amina");
  musa = await person("Musa");
  outsider = await person("Outsider");
  groupId = await createGroup(odayga, { name: "Chat fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
  await joinGroup(musa, await createInvite(odayga, groupId, musa), true);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("group chat", () => {
  it("lets members write, and stores the text encrypted", async () => {
    await postMessage(amina, groupId, "  Salaam everyone,\n\n\n\nI paid today.  ");
    const raw = await db.message.findFirstOrThrow({ where: { groupId } });
    expect(raw.bodyEnc).not.toContain("paid");
    const chat = await readChat(await load(musa));
    expect(chat.at(-1)).toMatchObject({ who: "Amina", text: "Salaam everyone,\n\nI paid today.", mine: false });
  });

  it("refuses outsiders, empty and too long messages", async () => {
    await expect(postMessage(outsider, groupId, "hi")).rejects.toThrow("not in this group");
    await expect(postMessage(amina, groupId, "   ")).rejects.toThrow("Write");
    await expect(postMessage(amina, groupId, "x".repeat(1001))).rejects.toThrow("at most");
  });

  it("counts new messages until the member opens the chat", async () => {
    await postMessage(odayga, groupId, "Thank you Amina");
    expect(await unreadCount(await load(musa))).toBe(2);
    await postMessage(musa, groupId, "Me too");
    expect(await unreadCount(await load(musa))).toBe(0);
    expect(await unreadCount(await load(amina))).toBe(2);
  });

  it("lets a member delete only their own message, and the odayga remove any", async () => {
    const chat = await readChat(await load(odayga));
    const aminas = chat.find((m) => m.who === "Amina")!;
    const musas = chat.find((m) => m.who === "Musa")!;
    await expect(deleteMessage(musa, groupId, aminas.id)).rejects.toThrow("your own");
    await deleteMessage(musa, groupId, musas.id);
    await deleteMessage(odayga, groupId, aminas.id);
    const after = await readChat(await load(amina));
    expect(after.find((m) => m.id === musas.id)).toMatchObject({ text: null, deleted: "Deleted by the sender" });
    expect(after.find((m) => m.id === aminas.id)).toMatchObject({ text: null, deleted: "Removed by the odayga" });
    const raw = await db.message.findUniqueOrThrow({ where: { id: aminas.id } });
    expect(await load(odayga).then((l) => l.cipher.dec("message", raw.bodyEnc))).toBe("");
  });

  it("slows down someone sending too fast", async () => {
    for (let i = 0; i < PER_MINUTE; i++) await db.message.create({ data: { groupId, membershipId: (await load(musa)).me.membershipId, bodyEnc: "x" } });
    await expect(postMessage(musa, groupId, "one more")).rejects.toThrow("too fast");
  });
});

describe("staff payment status", () => {
  it("shows staff billing facts only, never group data", async () => {
    const support = await person("Support", "SUPPORT");
    const status = await billingStatus(support, [odayga.id, amina.id, outsider.id]);
    expect(status.get(odayga.id)).toMatch(/^odayga/);
    expect(status.get(amina.id)).toMatch(/member of 1 group, paying in 0/);
    expect(status.get(outsider.id)).toBe("no groups");
    expect([...status.values()].join(" ")).not.toMatch(/Chat fund|Amina|Hodan/);
  });

  it("reads no encrypted group fields", () => {
    const code = readFileSync("src/lib/staff-billing.ts", "utf8");
    expect(code).not.toMatch(/Enc\b|wrappedKey|db\.(message|proof|entry|statement|invite)/);
  });

  it("is not for ordinary users", async () => {
    expect((await billingStatus(amina, [odayga.id])).size).toBe(0);
  });
});

describe("private messages", () => {
  it("are seen only by the two people, not the odayga or the group", async () => {
    const [a, m] = [await load(amina), await load(musa)];
    const to = m.me.membershipId;
    await db.message.deleteMany({ where: { groupId } });
    await postMessage(amina, groupId, "Just for Musa", to);
    expect(await readChat(a)).toEqual([]);
    expect((await readChat(m, a.me.membershipId)).map((x) => x.text)).toEqual(["Just for Musa"]);
    for (const v of [odayga]) {
      const l = await load(v);
      expect(await readChat(l, to)).toEqual([]);
      expect(await readChat(l, a.me.membershipId)).toEqual([]);
      expect(await unreadCount(l)).toBe(0);
      const id = (await db.message.findFirstOrThrow({ where: { groupId } })).id;
      await expect(deleteMessage(v, groupId, id)).rejects.toThrow("not found");
    }
    expect(await unreadCount(m)).toBe(1);
    await markRead(m, a.me.membershipId);
    expect(await unreadCount(m)).toBe(0);
  });

  it("cannot be sent to yourself or to someone outside the group", async () => {
    const a = await load(amina);
    await expect(postMessage(amina, groupId, "Hi", a.me.membershipId)).rejects.toThrow("Choose someone");
    await expect(postMessage(amina, groupId, "Hi", "00000000-0000-0000-0000-000000000000")).rejects.toThrow("Choose someone");
  });
});

describe("editing and replying", () => {
  it("lets only the sender edit, for 15 minutes, and marks it", async () => {
    await db.message.deleteMany({ where: { groupId } });
    await postMessage(amina, groupId, "Helo");
    const id = (await db.message.findFirstOrThrow({ where: { groupId } })).id;
    await expect(editMessage(odayga, groupId, id, "Changed")).rejects.toThrow("not found");
    await editMessage(amina, groupId, id, "Hello");
    expect((await readChat(await load(amina)))[0]).toMatchObject({ text: "Hello", edited: true, canEdit: true });
    await db.message.update({ where: { id }, data: { createdAt: new Date(Date.now() - 16 * 60_000) } });
    await expect(editMessage(amina, groupId, id, "Late")).rejects.toThrow("15 minutes");
  });

  it("never quotes a private message into the group", async () => {
    await db.message.deleteMany({ where: { groupId } });
    const to = (await load(musa)).me.membershipId;
    await postMessage(amina, groupId, "Secret", to);
    const id = (await db.message.findFirstOrThrow({ where: { groupId } })).id;
    await expect(postMessage(amina, groupId, "Look", null, id)).rejects.toThrow("not found");
    await postMessage(amina, groupId, "Yes", to, id);
    expect((await readChat(await load(musa), (await load(amina)).me.membershipId)).at(-1)?.reply?.text).toBe("Secret");
  });
});
