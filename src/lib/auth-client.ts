"use client";
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, twoFactorClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields({ user: { termsVersion: { type: "string", required: false } } }),
    twoFactorClient({
      // After a correct password, people with two-step login go to the code page.
      twoFactorPage: "/sign-in/two-step",
    }),
  ],
});
