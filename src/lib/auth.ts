import "server-only";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { haveIBeenPwned, twoFactor } from "better-auth/plugins";
import { audit, ipFrom, type AuditAction } from "@/lib/audit";
import { emailOff } from "@/lib/config";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { TERMS_VERSION } from "@/lib/legal";

const LOCKED_MESSAGE = "This account is locked. Contact Qaaraan Pay support.";

export const auth = betterAuth({
  appName: "Qaaraan Pay",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: !emailOff,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 30,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your Qaaraan Pay password",
        text: `Use this link within 30 minutes to choose a new password:\n${url}\n\nIf you did not ask for this, ignore this email. Your password stays the same.`,
      });
    },
    onPasswordReset: async ({ user }, request) => {
      await audit({ action: "auth.password_reset", actorId: user.id, ipAddress: ipFrom(request?.headers) });
    },
  },

  emailVerification: {
    sendOnSignUp: !emailOff,
    sendOnSignIn: !emailOff,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Confirm your email for Qaaraan Pay",
        text: `Confirm your email address with this link (valid for 24 hours):\n${url}`,
      });
    },
    afterEmailVerification: async (user, request) => {
      await audit({ action: "auth.email_verified", actorId: user.id, ipAddress: ipFrom(request?.headers) });
    },
  },

  user: {
    additionalFields: {
      // Never accepted from a form (input: false). Changed only by our own server code.
      platformRole: { type: "string", input: false, defaultValue: "USER", required: false },
      lockedAt: { type: "date", input: false, required: false },
      // Sent by the sign-up form; the server only accepts the current version (see databaseHooks).
      termsVersion: { type: "string", input: true, required: false },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    freshAge: 60 * 15,
  },

  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 10, max: 5 },
      "/request-password-reset": { window: 60 * 10, max: 3 },
      "/two-factor/verify-totp": { window: 60, max: 5 },
      "/two-factor/verify-backup-code": { window: 60, max: 5 },
      "/two-factor/verify-otp": { window: 60, max: 5 },
      "/two-factor/send-otp": { window: 60 * 10, max: 5 },
    },
  },

  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
  },

  databaseHooks: {
    user: {
      create: {
        // Nobody gets an account without agreeing to the current terms and privacy policy.
        before: async (user) => {
          if ((user as { termsVersion?: unknown }).termsVersion !== TERMS_VERSION) {
            throw new APIError("BAD_REQUEST", { message: "Please agree to the terms of use and privacy policy." });
          }
        },
      },
      update: {
        after: async (user, ctx) => {
          // Two-step login is switched on when the first code is confirmed.
          if ((ctx?.path === "/two-factor/verify-totp" || ctx?.path === "/two-factor/verify-otp") && user.twoFactorEnabled === true) {
            await audit({ action: "auth.two_factor_enabled", actorId: user.id, ipAddress: ipFrom(ctx.request?.headers ?? ctx.headers) });
          }
        },
      },
    },
    session: {
      create: {
        // A locked account can never get a session, whatever path it signs in by.
        before: async (session, ctx) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { lockedAt: true } });
          if (user?.lockedAt) {
            await audit({
              action: "auth.sign_in_blocked_locked",
              actorId: session.userId,
              ipAddress: ipFrom(ctx?.request?.headers ?? ctx?.headers),
            });
            throw new APIError("FORBIDDEN", { message: LOCKED_MESSAGE });
          }
        },
      },
    },
  },

  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const failed = isAPIError(ctx.context.returned);
      const ip = ipFrom(ctx.request?.headers ?? ctx.headers);
      const userId = ctx.context.newSession?.user.id ?? ctx.context.session?.user.id ?? null;
      const log = (action: AuditAction, detail?: Record<string, string>) =>
        audit({ action, actorId: userId, ipAddress: ip, detail });

      switch (ctx.path) {
        case "/sign-up/email": {
          // No session yet (the email is not confirmed), so take the new account's id from the reply.
          const created = ctx.context.returned as { user?: { id?: string } } | undefined;
          if (!failed) await audit({ action: "auth.sign_up", actorId: created?.user?.id ?? null, ipAddress: ip });
          break;
        }
        case "/sign-in/email":
          if (failed) {
            // Record the attempt without the email address, to keep the log free of personal data.
            await audit({ action: "auth.sign_in_failed", ipAddress: ip });
          } else if (ctx.context.newSession) {
            await log("auth.sign_in");
          }
          break;
        case "/sign-out":
          await log("auth.sign_out");
          break;
        case "/request-password-reset":
          if (!failed) await audit({ action: "auth.password_reset_requested", ipAddress: ip });
          break;
        case "/change-password":
          if (!failed) await log("auth.password_changed");
          break;
        case "/two-factor/verify-totp":
        case "/two-factor/verify-otp":
        case "/two-factor/verify-backup-code":
          if (failed) await audit({ action: "auth.two_factor_failed", ipAddress: ip });
          else await log("auth.two_factor_passed");
          break;
        case "/two-factor/disable":
          if (!failed) await log("auth.two_factor_disabled");
          break;
      }
    }),
  },

  plugins: [
    twoFactor({
      issuer: "Qaaraan Pay",
      // "Trust this phone": no code on that phone for 30 days (Dahir, 26 Dec 2026).
      trustDeviceMaxAge: 30 * 24 * 60 * 60,
      // A 6-digit code sent by email, the easy way for most people (no authenticator app).
      otpOptions: {
        period: 10, // minutes
        digits: 6,
        allowedAttempts: 5,
        storeOTP: "hashed",
        sendOTP: async ({ user, otp }) => {
          await sendEmail({
            to: user.email,
            subject: `Your Qaaraan Pay code: ${otp}`,
            text:
              `Your Qaaraan Pay sign-in code is ${otp}\n\n` +
              "It works for 10 minutes. Never share it: Qaaraan Pay will never ask you for it.\n\n" +
              "If you did not try to sign in, change your password straight away.",
          });
        },
      },
      // Two-step login switches on only after the person proves the code works.
      skipVerificationOnEnable: false,
      accountLockout: { enabled: true, maxFailedAttempts: 5, durationSeconds: 15 * 60 },
    }),
    haveIBeenPwned({
      enabled: process.env.QP_SKIP_PWNED_CHECK !== "1",
      customPasswordCompromisedMessage:
        "This password has appeared in a data leak elsewhere. Please choose a different one.",
    }),
    nextCookies(), // must stay last
  ],
});

export type Session = typeof auth.$Infer.Session;
