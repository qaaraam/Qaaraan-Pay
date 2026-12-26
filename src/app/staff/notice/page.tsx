import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { NOTICE_MAX, noticeSetup } from "@/lib/staff-notice";
import { NoticeForm } from "../staff-forms";

export const metadata: Metadata = { title: "Send a notice" };

export default async function NoticePage() {
  await requireStaff("notice.send");
  const setup = await noticeSetup();
  return (
    <div className="grid max-w-xl gap-5">
      <h1 className="text-3xl font-bold">Send a notice</h1>
      <p className="text-mute">
        Sends a short notification to the phone of everyone who turned on notifications in Qaaraan Pay. Write it in the language your members read.
        Don&apos;t put anyone&apos;s name, money or private details in it: it shows on the phone&apos;s lock screen.
      </p>
      <ul className="rounded-xl border border-line px-4">
        <li className="flex justify-between gap-3 border-b border-line py-2">
          <span>Notification keys (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)</span>
          <span className={`font-semibold ${setup.keys ? "text-good" : "text-bad"}`}>{setup.keys ? "Set" : "Missing"}</span>
        </li>
        <li className="flex justify-between gap-3 py-2">
          <span>Phones with notifications on</span>
          <span className="font-semibold">{setup.phones}</span>
        </li>
      </ul>
      <NoticeForm ready={setup.keys} max={NOTICE_MAX} />
    </div>
  );
}
