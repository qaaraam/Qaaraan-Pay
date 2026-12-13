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
      body: { name: "No Email", email, password: "steady lantern harbour 88" },
      headers: new Headers(),
    });
    expect(result.token).toBeTruthy();
    const signIn = await auth.api.signInEmail({ body: { email, password: "steady lantern harbour 88" }, headers: new Headers() });
    expect(signIn.user.email).toBe(email);
  });
});
