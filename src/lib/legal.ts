/**
 * Details the privacy policy and terms need. Fill these in before launch; until then the pages
 * say "to be added" and carry a draft notice. Changing the terms? Change TERMS_VERSION too:
 * new sign-ups then record that they agreed to the new version.
 */
export const TERMS_VERSION = "2026-12-26";
export const LEGAL_UPDATED = "27 December 2026";

export const OPERATOR = {
  /** The business that runs Qaaraan Pay and receives the fees (Dahir decides: Midnimo or a new company). */
  name: "Qaaraan Pay" as string | null,
  address: "350/A Howard Way, Interchange Park, Newport Pagnell, MK16 9PY" as string | null,
  /** Where people write about their data or a complaint. */
  email: "support@qaaraanpay.com" as string | null,
  /** General questions. */
  infoEmail: "info@qaaraanpay.com",
  /** The Cal.com calendar behind "Book a call" (/book): username/event. The same one as haldoor.co.uk/book. */
  calLink: "nur-kasim-m0eszm/30min",
  /** ICO registration number, once the data protection fee is paid. */
  icoNumber: null as string | null,
};

export const legalDetailsReady = () => !!(OPERATOR.name && OPERATOR.address && OPERATOR.email && OPERATOR.icoNumber);
