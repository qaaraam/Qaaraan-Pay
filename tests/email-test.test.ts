import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { sendTestEmail } from "@/lib/email-test";

const run = `et${Date.now()}`;
type Sent = { to: string[]; subject: string; text: string };
let sent: Sent[] = [];

beforeEach(() => {
  sent = [];
  process.env.RESEND_API_KEY = "re_test_only";
  process.env.EMAIL_FROM = "Qaaraan Pay <test@example.test>";
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body) as Sent);
    return new Response("{}", { status: 200 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
});
afterAll(async () => {
  await db.$disconnect();
});

async function person(name: string, role: Viewer["role"]): Promise<Viewer> {
  const user = await db.user.create({ data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, platformRole: role } });
  return { id: user.id, email: user.email, name: user.name, role, twoFactorEnabled: false };
}

describe("staff test email", () => {
  it("sends only to the staff member's own address, at most once a minute, and logs it", async () => {
    const staff = await person("Sahra", "SUPPORT");
    const first = await sendTestEmail(staff);
    expect(first.ok).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toEqual([staff.email]);
    expect(await db.auditLog.count({ where: { action: "staff.sent_test_email", actorId: staff.id } })).toBe(1);

    const again = await sendTestEmail(staff);
    expect(again.ok).toBe(false);
    expect(sent).toHaveLength(1);
    expect((await sendTestEmail(staff, new Date(Date.now() + 61_000))).ok).toBe(true);
  });

  it("refuses people who are not staff, and says what is missing", async () => {
    const user = await person("Ali", "USER");
    expect((await sendTestEmail(user)).ok).toBe(false);
    const staff = await person("Idil", "ADMIN");
    delete process.env.RESEND_API_KEY;
    expect(await sendTestEmail(staff)).toEqual({ ok: false, message: expect.stringContaining("RESEND_API_KEY") });
    expect(sent).toHaveLength(0);
  });

  it("shows Resend's refusal instead of claiming it was sent", async () => {
    const staff = await person("Fowsia", "ADMIN");
    vi.stubGlobal("fetch", async () => new Response("domain not verified", { status: 403 }));
    const result = await sendTestEmail(staff);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("domain not verified");
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });
    expect((await sendTestEmail(staff, new Date(Date.now() + 120_000))).message).toContain("Could not reach the email service");
  });
});
