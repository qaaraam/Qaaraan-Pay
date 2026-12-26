import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { postMessage } from "@/lib/chat";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { decideProof, submitProof } from "@/lib/money";
import { runDailyEmails } from "@/lib/notices";
import { GET as cron } from "@/app/api/cron/daily/route";

const run = `n${Date.now()}`;
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const day = 86_400_000;

type Sent = { to: string[]; subject: string; text: string };
let sent: Sent[] = [];
let failNext = false;
let failFor: string | null = null;

beforeEach(() => {
  sent = [];
  process.env.RESEND_API_KEY = "re_test_only";
  process.env.EMAIL_FROM = "Qaaraan Pay <test@example.test>";
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    expect(url).toBe("https://api.resend.com/emails");
    const body = JSON.parse(init.body) as Sent;
    if (failNext || failFor === body.to[0]) {
      failNext = false;
      return new Response("busy", { status: 500 });
    }
    sent.push(body);
    return new Response("{}", { status: 200 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.STRIPE_SECRET_KEY;
});
afterAll(async () => {
  await db.$disconnect();
});

async function person(name: string): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
}

let odayga: Viewer, amina: Viewer;
let groupId: string;
const to = (v: Viewer) => sent.filter((s) => s.to[0] === v.email);

beforeAll(async () => {
  odayga = await person("Hodan");
  amina = await person("Amina");
  groupId = await createGroup(odayga, { name: "Secret Roof Fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
});

describe("proof emails", () => {
  it("tells the odayga a proof is waiting, without group details", async () => {
    await submitProof(amina, groupId, { amount: "73.21", paidOn: "2026-12-01", note: "private note", file: { bytes: PNG, name: "p.png" } });
    const mail = to(odayga);
    expect(mail).toHaveLength(1);
    expect(mail[0]!.subject).toMatch(/waiting/);
    expect(mail[0]!.text).toContain(`/groups/${groupId}`);
    expect(JSON.stringify(mail)).not.toMatch(/Secret Roof|73\.21|private note|Amina/);
  });

  it("tells the member the decision, but not the reason", async () => {
    const proof = await db.proof.findFirstOrThrow({ where: { groupId } });
    await decideProof(odayga, groupId, proof.id, "reject", "Wrong account number shown");
    const mail = to(amina);
    expect(mail[0]!.subject).toMatch(/not accepted/);
    expect(JSON.stringify(mail)).not.toMatch(/Wrong account/);
  });

  it("never lets a failed email stop the action", async () => {
    failNext = true;
    await expect(
      submitProof(amina, groupId, { amount: "5", paidOn: "2026-12-01", note: "", file: { bytes: PNG, name: "p.png" } }),
    ).resolves.toBeTypeOf("string");
  });
});

describe("the daily emails", () => {
  it("sends one chat summary a day, and none when switched off", async () => {
    await postMessage(odayga, groupId, "Meeting on Friday about the secret roof");
    const now = new Date();
    await runDailyEmails(now);
    await runDailyEmails(now);
    const chat = to(amina).filter((m) => /group chat/.test(m.subject));
    expect(chat).toHaveLength(1);
    expect(chat[0]!.text).not.toMatch(/Friday|roof/);
    expect(to(odayga).filter((m) => /group chat/.test(m.subject))).toHaveLength(0);

    await db.user.update({ where: { id: amina.id }, data: { chatEmails: false } });
    await runDailyEmails(new Date(now.getTime() + day));
    expect(to(amina).filter((m) => /group chat/.test(m.subject))).toHaveLength(1);
    await db.user.update({ where: { id: amina.id }, data: { chatEmails: true } });
  });

  it("reminds members before the free time ends, when payment is due, and when paused: once each", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key_used_in_tests_only";
    const membership = (await loadGroup(amina, groupId))!.me.membershipId;
    await db.membership.update({ where: { id: membership }, data: { joinedAt: new Date(Date.now() - 60 * day) } });
    const freeUntil = new Date(Date.now() + 2 * day);
    await db.group.update({ where: { id: groupId }, data: { feePaidAt: new Date(), freeUntil } });

    const subjects = () => to(amina).map((m) => m.subject);
    await runDailyEmails(new Date());
    await runDailyEmails(new Date());
    expect(subjects().filter((s) => /ends soon/.test(s))).toHaveLength(1);

    await runDailyEmails(new Date(freeUntil.getTime() + day));
    expect(subjects().filter((s) => /Please pay/.test(s))).toHaveLength(1);

    await runDailyEmails(new Date(freeUntil.getTime() + 9 * day));
    expect(subjects().filter((s) => /paused/.test(s))).toHaveLength(1);
    expect(to(odayga).filter((m) => /pay|paused|free time/i.test(m.subject))).toHaveLength(0);
  });

  it("tries again tomorrow if today's email failed", async () => {
    await postMessage(odayga, groupId, "another one");
    const later = new Date(Date.now() + 20 * day);
    await db.membership.updateMany({ where: { groupId, userId: amina.id }, data: { chatReadAt: null } });
    failFor = amina.email;
    await runDailyEmails(later);
    failFor = null;
    const record = await db.emailSent.findFirst({ where: { userId: amina.id, kind: "chat", key: `${groupId}:${later.toISOString().slice(0, 10)}` } });
    expect(record).toBeNull();
  });
});

describe("the daily job's address", () => {
  it("refuses anyone without the secret", async () => {
    process.env.CRON_SECRET = "a-long-random-secret-for-tests";
    expect((await cron(new Request("http://x/api/cron/daily"))).status).toBe(401);
    expect((await cron(new Request("http://x/api/cron/daily", { headers: { authorization: "Bearer wrong" } }))).status).toBe(401);
    const ok = await cron(new Request("http://x/api/cron/daily", { headers: { authorization: "Bearer a-long-random-secret-for-tests" } }));
    expect(ok.status).toBe(200);
    delete process.env.CRON_SECRET;
  });
});
