/**
 * Somali was approved by Dahir on 13 Dec 2026, so it is on everywhere.
 * To hide it again without a code change, set QP_SOMALI=0 in Vercel and redeploy.
 */
export const somaliOn = () => process.env.QP_SOMALI !== "0";
export const LANG_COOKIE = "qp_lang";
