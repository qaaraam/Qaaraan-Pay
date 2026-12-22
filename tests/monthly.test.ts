import { describe, expect, it } from "vitest";
import { monthly } from "@/lib/monthly";

const line = (day: string, direction: "IN" | "OUT", amount: number, source = "PROOF") => ({ date: new Date(`${day}T00:00:00Z`), direction, amount, source });

describe("monthly", () => {
  it("adds up each month and carries the balance", () => {
    const months = monthly(
      [line("2026-05-10", "IN", 1000), line("2026-11-01", "IN", 5000, "OPENING_BALANCE"), line("2026-11-02", "IN", 200), line("2026-12-03", "OUT", 700)],
      new Date("2026-12-22T00:00:00Z"),
    );
    expect(months.map((m) => m.key)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(months[0]).toMatchObject({ start: 1000, end: 1000 });
    expect(months[4]).toMatchObject({ in: 200, out: 0, start: 1000, end: 6200 });
    expect(months[5]).toMatchObject({ in: 0, out: 700, start: 6200, end: 5500 });
  });
});
