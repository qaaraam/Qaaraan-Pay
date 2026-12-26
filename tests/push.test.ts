import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { postMessage } from "@/lib/chat";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { pushTo, removePhone, savePhone, setPushSender } from "@/lib/push";
import { sendNotice } from "@/lib/staff-notice";

const run = `p${Date.now()}`;
type Sent = { endpoint: string; notice: { title: string; body: string; url: string } };
let sent: Sent[] = [];
let gone = new Set<string>();

async function person(name: string, role: "USER" | "ADMIN" | "SUPPORT" = "USER"): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true, platformRole: role },
  });
  return { id: user.id, email: user.email, name: user.name, role, twoFactorEnabled: true };
}
const phone = (who: Viewer, lang: "en" | "so" = "en") =>
  savePhone(who.id, { endpoint: `https://push.example.test/${who.name}-${run}`, p256dh: "p".repeat(20), auth: "a".repeat(16), lang });
const to = (who: Viewer) => sent.filter((s) => s.endpoint.includes(`/${who.name}-${run}`));

let odayga: Viewer, amina: Viewer, musa: Viewer, admin: Viewer, support: Viewer;
let groupId: string;

beforeAll(async () => {
  process.env.VAPID_PUBLIC_KEY = "test-public";
  process.env.VAPID_PRIVATE_KEY = "test-private";
  setPushSender(async (sub, payload) => {
    if (gone.has(sub.endpoint)) throw Object.assign(new Error("gone"), { statusCode: 410 });
    sent.push({ endpoint: sub.endpoint, notice: JSON.parse(payload) });
  });
  odayga = await person("Hodan");
  amina = await person("Amina");
  musa = await person("Musa");
  admin = await person("Admin", "ADMIN");
  support = await person("Support", "SUPPORT");
  groupId = await createGroup(odayga, { name: "Push fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
  await joinGroup(musa, await createInvite(odayga, groupId, musa), true);
  await phone(odayga);
  await phone(amina, "so");
  await phone(musa);
});

beforeEach(() => {
  sent = [];
  gone = new Set();
});

afterAll(async () => {
  setPushSender(null);
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  await db.$disconnect();
});

describe("push notifications", () => {
  it("sends the group head's group message to every other member, in their language, without the text", async () => {
    await postMessage(odayga, groupId, "Secret plan for the money");
    expect(to(odayga)).toHaveLength(0);
    expect(to(musa)[0].notice.body).toBe("The group head sent a message to the group.");
    expect(to(amina)[0].notice.body).toBe("Odayga ayaa fariin u diray kooxda.");
    expect(JSON.stringify(sent)).not.toContain("Secret");
    expect(JSON.stringify(sent)).not.toContain("Push fund");
    expect(to(musa)[0].notice.url).toBe(`/groups/${groupId}/chat?to=everyone`);
  });

  it("sends a private message from the head only to that member", async () => {
    const loaded = (await loadGroup(odayga, groupId))!;
    const musaId = loaded.members.find((m) => m.userId === musa.id)!.membershipId;
    await postMessage(odayga, groupId, "Just for you", musaId);
    expect(sent).toHaveLength(1);
    expect(to(musa)[0].notice.body).toBe("The group head sent you a message.");
    expect(to(musa)[0].notice.url).toBe(`/groups/${groupId}/chat?to=${loaded.me.membershipId}`);
  });

  it("sends nothing for an ordinary member's message", async () => {
    await postMessage(amina, groupId, "Hello all");
    expect(sent).toHaveLength(0);
  });

  it("forgets a phone the push service says is gone", async () => {
    gone.add(`https://push.example.test/Musa-${run}`);
    expect(await pushTo([musa.id, amina.id], { title: "t", body: "b", url: "/" })).toBe(1);
    expect(await db.pushSubscription.count({ where: { userId: musa.id } })).toBe(0);
    await phone(musa);
  });

  it("lets a person turn a phone off, and moves a phone to whoever signs in on it next", async () => {
    await removePhone(amina.id, `https://push.example.test/Amina-${run}`);
    expect(await db.pushSubscription.count({ where: { userId: amina.id } })).toBe(0);
    await savePhone(amina.id, { endpoint: `https://push.example.test/Musa-${run}`, p256dh: "q".repeat(20), auth: "b".repeat(16), lang: "so" });
    expect(await db.pushSubscription.count({ where: { userId: musa.id } })).toBe(0);
    await removePhone(amina.id, `https://push.example.test/Musa-${run}`);
    await phone(musa);
    await phone(amina, "so");
  });
});

describe("notice from Qaaraan Pay staff", () => {
  it("only admins can send, with a sensible length", async () => {
    expect((await sendNotice(support, "Hello everyone")).ok).toBe(false);
    expect((await sendNotice(admin, "Hi")).message).toContain("at least 5");
    expect((await sendNotice(admin, "x".repeat(201))).message).toContain("at most");
    expect(sent).toHaveLength(0);
  });

  it("goes to everyone with notifications on except locked accounts, once every 5 minutes, and is logged", async () => {
    await db.user.update({ where: { id: musa.id }, data: { lockedAt: new Date() } });
    const result = await sendNotice(admin, "  New: reports   are ready ");
    expect(result.ok).toBe(true);
    expect(to(musa)).toHaveLength(0);
    expect(to(amina)[0].notice).toMatchObject({ title: "Qaaraan Pay", body: "New: reports are ready", url: "/account" });
    expect(to(odayga)).toHaveLength(1);
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "staff.sent_notice", actorId: admin.id } });
    expect(JSON.stringify(log.detail)).not.toContain("reports");
    expect((await sendNotice(admin, "Another one")).ok).toBe(false);
    await db.user.update({ where: { id: musa.id }, data: { lockedAt: null } });
  });
});
