/**
 * Somali is shown only where it is switched on: always in development, and live only once
 * Dahir has approved the wording (Vercel setting QP_SOMALI=1). Until then everyone sees English.
 */
export const somaliOn = () => process.env.QP_SOMALI === "1" || process.env.NODE_ENV !== "production";
export const LANG_COOKIE = "qp_lang";
