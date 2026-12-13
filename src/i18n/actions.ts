"use server";
import { cookies } from "next/headers";
import { LANG_COOKIE, somaliOn } from "./config";

/** Saves the chosen language for a year. Somali can only be chosen where it is switched on. */
export async function setLangAction(form: FormData) {
  const lang = form.get("lang") === "so" && somaliOn() ? "so" : "en";
  (await cookies()).set(LANG_COOKIE, lang, {
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
