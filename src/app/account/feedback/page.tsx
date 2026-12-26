import type { Metadata } from "next";
import { requireViewer } from "@/lib/dal";
import { cleanPage, FEEDBACK_KINDS, FEEDBACK_MAX } from "@/lib/feedback";
import { getT } from "@/i18n/server";
import { FeedbackForm } from "./feedback-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("nav.feedback") };
}

export default async function FeedbackPage({ searchParams }: PageProps<"/account/feedback">) {
  const viewer = await requireViewer();
  const t = await getT();
  const { from } = await searchParams;
  return (
    <div className="mx-auto grid w-full max-w-xl gap-5">
      <div>
        <h1 className="text-3xl leading-tight font-bold">{t("fb.title")}</h1>
        <p className="mt-2 text-mute">{t("fb.text")}</p>
      </div>
      <FeedbackForm email={viewer.email} from={typeof from === "string" ? cleanPage(from) : ""} kinds={FEEDBACK_KINDS} max={FEEDBACK_MAX} />
    </div>
  );
}
