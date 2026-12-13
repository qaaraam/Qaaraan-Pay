/**
 * Details the privacy policy and terms need. Fill these in before launch; until then the pages
 * say "to be added" and carry a draft notice. Changing the terms? Change TERMS_VERSION too:
 * new sign-ups then record that they agreed to the new version.
 */
export const TERMS_VERSION = "2026-12-13";
export const LEGAL_UPDATED = "13 December 2026";

export const OPERATOR = {
  /** The business that runs Qaaraan Pay and receives the fees (Dahir decides: Midnimo or a new company). */
  name: null as string | null,
  address: null as string | null,
  /** Where people write about their data or a complaint. */
  email: null as string | null,
  /** ICO registration number, once the data protection fee is paid. */
  icoNumber: null as string | null,
};

export const legalDetailsReady = () => !!(OPERATOR.name && OPERATOR.address && OPERATOR.email && OPERATOR.icoNumber);
