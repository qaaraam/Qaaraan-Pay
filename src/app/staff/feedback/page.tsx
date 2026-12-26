import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { listFeedback, type FeedbackKind } from "@/lib/feedback";
import { feedbackDoneAction } from "../actions";
import { Card, dayTime, Empty, PageHead, Pager, Pill, Tabs } from "../parts";

export const metadata: Metadata = { title: "Feedback" };

const KIND: Record<FeedbackKind, { label: string; tone: "good" | "bad" | "plain" }> = {
  PROBLEM: { label: "Did not work", tone: "bad" },
  CONFUSING: { label: "Confusing", tone: "bad" },
  IDEA: { label: "Idea", tone: "plain" },
  PRAISE: { label: "Likes it", tone: "good" },
};

export default async function StaffFeedbackPage({ searchParams }: PageProps<"/staff/feedback">) {
  const viewer = await requireStaff("feedback.view");
  const params = await searchParams;
  const done = params.show === "done";
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const { rows, total, pages } = await listFeedback(viewer, done, page);
  const reply = "?subject=" + encodeURIComponent("Your message to Qaaraan Pay");

  return (
    <div className="grid gap-5">
      <PageHead title="Feedback" text={`${total} ${done ? "done" : "to read"}. Sent from the app's feedback page.`} />
      <Tabs items={[{ href: "/staff/feedback", label: "New", on: !done }, { href: "/staff/feedback?show=done", label: "Done", on: done }]} />
      <Card flush>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((f) => (
              <li key={f.id} className="grid gap-2 px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
                  <Pill tone={KIND[f.kind].tone}>{KIND[f.kind].label}</Pill>
                  <span>{dayTime(f.createdAt)}</span>
                  {f.page && <span className="break-all">from {f.page}</span>}
                </div>
                <p className="break-words whitespace-pre-wrap">{f.text}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <a href={`mailto:${f.user.email}${reply}`} className="inline-flex min-h-11 items-center font-semibold break-all text-brand underline">
                    Answer {f.user.email}
                  </a>
                  <form action={feedbackDoneAction}>
                    <input type="hidden" name="id" value={f.id} />
                    <button name="done" value={done ? "0" : "1"} className="min-h-11 rounded-full border border-line bg-white px-5 font-semibold hover:bg-soft">
                      {done ? "Move back to New" : "Mark as done"}
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{done ? "Nothing is marked as done yet." : "Nothing new to read."}</Empty>
        )}
      </Card>
      <Pager page={page} pages={pages} href={(p) => `/staff/feedback?${new URLSearchParams({ page: String(p), ...(done ? { show: "done" } : {}) })}`} />
    </div>
  );
}
