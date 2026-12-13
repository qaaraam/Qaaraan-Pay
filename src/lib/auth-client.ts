"use client";
import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    twoFactorClient({
      // After a correct password, people with two-step login go to the code page.
      twoFactorPage: "/sign-in/two-step",
    }),
  ],
});
