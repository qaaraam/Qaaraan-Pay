import { afterEach, describe, expect, it, vi } from "vitest";
import { bookCall, freeTimes, monthAfter } from "@/lib/booking";

// Cal.com is stood in by a fake: no test ever books a real call.
const cal = (status: number, body: unknown) => {
  const fake = vi.fn(async (...args: [url: string, init?: RequestInit]) => {
    void args;
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", fake);
  return fake;
};
afterEach(() => vi.unstubAllGlobals());

const good = { start: "2026-12-28T10:00:00.000+01:00", timeZone: "Europe/Paris", name: " Amina ", email: "amina@example.test", notes: "" };
const now = new Date("2026-12-31T23:30:00Z");

describe("book a call", () => {
  it("works out the month in the person's own time zone", () => {
    expect(monthAfter(now, 0, "Europe/London")).toBe("2026-12");
    expect(monthAfter(now, 0, "Africa/Mogadishu")).toBe("2027-01");
    expect(monthAfter(now, 2, "Europe/London")).toBe("2027-02");
  });

  it("lists this month's free times only", async () => {
    const fake = cal(200, { data: { "2026-11-30": [{ start: "a" }], "2026-12-28": [{ start: "b" }, { start: "c" }], "2026-12-29": [], "2027-01-01": [{ start: "d" }] } });
    expect(await freeTimes(0, "Europe/London", now)).toEqual({ month: "2026-12", days: { "2026-12-28": ["b", "c"] } });
    const url = new URL(fake.mock.calls[0][0]);
    expect([url.searchParams.get("start"), url.searchParams.get("end")]).toEqual(["2026-11-30", "2027-01-02"]);
  });

  it("refuses strange months and time zones without asking Cal.com, and says when Cal.com is down", async () => {
    const fake = cal(500, {});
    expect(await freeTimes(99, "Europe/London")).toBeNull();
    expect(await freeTimes(0, "Not/AZone")).toBeNull();
    expect(fake).not.toHaveBeenCalled();
    expect(await freeTimes(0, "Europe/London")).toBeNull();
  });

  it("books in UTC with only what was typed", async () => {
    const fake = cal(201, { status: "success", data: { status: "accepted" } });
    expect(await bookCall(good)).toBe("booked");
    const sent = JSON.parse(String(fake.mock.calls[0][1]?.body));
    expect(sent.start).toBe("2026-12-28T09:00:00.000Z");
    expect(sent.attendee).toEqual({ name: "Amina", email: "amina@example.test", timeZone: "Europe/Paris", language: "en" });
    expect(sent.bookingFieldsResponses).toBeUndefined();
  });

  it("tells apart waiting, taken, unclear and wrong details", async () => {
    cal(201, { status: "success", data: { status: "pending" } });
    expect(await bookCall(good)).toBe("requested");
    cal(409, {});
    expect(await bookCall(good)).toBe("refused");
    cal(502, {});
    expect(await bookCall(good)).toBe("unknown");
    const fake = cal(201, {});
    expect(await bookCall({ ...good, email: "no" })).toBe("invalid");
    expect(await bookCall({ ...good, start: "tomorrow" })).toBe("invalid");
    expect(fake).not.toHaveBeenCalled();
  });
});
