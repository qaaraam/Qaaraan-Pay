import "server-only";

/**
 * Test mode without email: sign-up needs no email confirmation, and no emails are sent.
 * Only for testing with friends before an email service is set up. Switch it off before launch:
 * remove QP_SKIP_EMAIL_VERIFICATION from Vercel's settings.
 */
export const emailOff = process.env.QP_SKIP_EMAIL_VERIFICATION === "1";
