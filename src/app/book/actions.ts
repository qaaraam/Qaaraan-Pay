"use server";
import { bookCall, freeTimes, type BookResult, type FreeTimes } from "@/lib/booking";

// Open to everyone, signed in or not: these are public, like the page. The library checks what is sent.
export async function freeTimesAction(on: number, timeZone: string): Promise<FreeTimes | null> {
  return freeTimes(on, timeZone);
}

export async function bookCallAction(input: { start: string; timeZone: string; name: string; email: string; notes: string }): Promise<BookResult> {
  return bookCall(input);
}
