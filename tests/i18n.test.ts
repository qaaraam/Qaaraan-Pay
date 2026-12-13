import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { so } from "@/i18n/so";
import { fmt, formatDay } from "@/i18n/format";
import { SO_MESSAGES, translateMessage } from "@/i18n/server-messages";

const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("Somali text", () => {
  it("has a Somali line for every English line, with the same blanks to fill", () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(so[key], key).toBeTruthy();
      expect(slots(so[key]), key).toEqual(slots(en[key]));
    }
  });

  it("never uses an em dash or Heer with a bare number (Somali rules)", () => {
    for (const text of [...Object.values(so), ...Object.values(SO_MESSAGES)]) {
      expect(text).not.toMatch(/—/);
      expect(text).not.toMatch(/Heer [0-9]/);
    }
  });

  it("has Somali for every message the server code can send back", () => {
    const dir = join(process.cwd(), "src/lib");
    const fixed = new Set<string>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      const code = readFileSync(join(dir, file), "utf8");
      for (const m of code.matchAll(/GroupError\("([^"]+)"\)/g)) fixed.add(m[1]);
      for (const m of code.matchAll(/return "([A-Z][^"]+\.)";/g)) if (file === "data-rights.ts") fixed.add(m[1]);
    }
    expect(fixed.size).toBeGreaterThan(40);
    for (const message of fixed) expect(translateMessage(message, "so"), message).not.toBe(message);
    expect(translateMessage("The group name needs at least 3 characters.", "so")).toBe("Magaca kooxda waa inuu ahaadaa ugu yaraan 3 xaraf.");
    expect(translateMessage("Type CLOSE to confirm.", "so")).toBe("Qor CLOSE si aad u xaqiijiso.");
    expect(translateMessage("Something new.", "so")).toBe("Something new.");
    expect(translateMessage("Only the odayga can do this.", "en")).toBe("Only the odayga can do this.");
  });

  it("fills blanks and writes dates in both languages", () => {
    expect(fmt("Hello, {name}", { name: "Amina" })).toBe("Hello, Amina");
    const d = new Date("2026-12-13T12:00:00Z");
    expect(formatDay(d, "en")).toBe("13 December 2026");
    expect(formatDay(d, "so")).toBe("13 Diseembar 2026");
  });
});
