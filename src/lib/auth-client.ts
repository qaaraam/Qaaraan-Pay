"use client";
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, twoFactorClient } from "better-auth/client/plugins";

/** Which second steps this account can use at sign-in ("otp" = a code by email, "totp" = an app). */
export const TWO_STEP_METHODS_KEY = "qp-2fa-methods";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields({ user: { termsVersion: { type: "string", required: false } } }),
    twoFactorClient({
      // After a correct password, people with two-step login go to the code page.
      onTwoFactorRedirect: ({ twoFactorMethods }) => {
        sessionStorage.setItem(TWO_STEP_METHODS_KEY, JSON.stringify(twoFactorMethods ?? []));
        // A plugin has no router; a full page load is fine here.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/sign-in/two-step";
      },
    }),
  ],
});
