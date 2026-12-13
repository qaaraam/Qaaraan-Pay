import { TERMS_VERSION } from "@/lib/legal";
import { afterAll, describe, expect, it } from "vitest";

// Test mode without email: must be set before the app's modules load.
process.env.QP_SKIP_EMAIL_VERIFICATION = "1";
const { auth } = await import("@/lib/auth");
const { db } = await import("@/lib/db");

afterAll(async () => {
  await db.$disconnect();
});

describe("test mode without email", () => {
  it("signs a new account in straight away, without a confirmation email", async () => {
    const email = `noemail-${Date.now()}@example.test`;
    const result = await auth.api.signUpEmail({
      body: { name: "No Email", email, password: "steady lantern harbour 88", termsVersion: TERMS_VERSION },
      headers: new Headers(),
    });
    expect(result.token).toBeTruthy();
    const signIn = await auth.api.signInEmail({ body: { email, password: "steady lantern harbour 88" }, headers: new Headers() });
    expect(signIn.user.email).toBe(email);
  });
});

describe("groups in test mode without the master key", () => {
  it("locks a group with the test-mode key and opens it again, also after the master key is added", async () => {
    const { newGroupKey, unwrapGroupKey } = await import("@/lib/crypto");
    const saved = process.env.QP_MASTER_KEY;
    delete process.env.QP_MASTER_KEY;
    const { key, wrapped } = newGroupKey("11111111-1111-1111-1111-111111111111");
    expect(wrapped.startsWith("test:")).toBe(true);
    expect(unwrapGroupKey("11111111-1111-1111-1111-111111111111", wrapped).equals(key)).toBe(true);
    process.env.QP_MASTER_KEY = saved;
    expect(unwrapGroupKey("11111111-1111-1111-1111-111111111111", wrapped).equals(key)).toBe(true);
    expect(newGroupKey("22222222-2222-2222-2222-222222222222").wrapped.startsWith("test:")).toBe(false);
  });
});
