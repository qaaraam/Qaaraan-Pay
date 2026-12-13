import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MAX_MESSAGE, markRead, readChat } from "@/lib/chat";
import { requireViewer } from "@/lib/dal";
import { loadGroup } from "@/lib/groups";
import { ChatBox, ChatRefresher, DeleteMessage } from "../../chat-forms";

export const metadata: Metadata = { title: "Group chat" };

const time = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

export default async function ChatPage({ params }: PageProps<"/groups/[groupId]/chat">) {
  const viewer = await requireViewer();
  const { groupId } = await params;
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) notFound();
  const messages = await readChat(loaded);
  await markRead(loaded);
  const isOdayga = loaded.me.role === "ODAYGA";

  return (
    <div className="grid gap-4">
      <div>
        <Link href={`/groups/${groupId}`} className="inline-flex min-h-11 items-center font-semibold text-deep underline">
          ← {loaded.group.name}
        </Link>
        <h1 className="text-3xl font-bold">Group chat</h1>
        <p className="text-mute">Everyone in the group can read this. Messages cannot be edited.</p>
      </div>
      <ChatRefresher />
      {messages.length === 0 ? (
        <p className="rounded-xl bg-soft p-4 text-mute">No messages yet. Say hello to the group.</p>
      ) : (
        <ol className="grid gap-3">
          {messages.map((m) => (
            <li key={m.id} className={`grid max-w-[85%] gap-1 rounded-2xl p-3 ${m.mine ? "justify-self-end bg-deep text-white" : "justify-self-start bg-soft"}`}>
              <p className={`text-sm font-semibold ${m.mine ? "text-lime" : "text-deep"}`}>
                {m.mine ? "You" : m.who}
                {m.fromOdayga && " · odayga"}
              </p>
              {m.text === null ? (
                <p className="italic opacity-80">{m.deleted}</p>
              ) : (
                <p className="text-[17px] break-words whitespace-pre-wrap">{m.text}</p>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className={`text-xs ${m.mine ? "text-white/80" : "text-mute"}`}>{time(m.at)}</span>
                {m.text !== null && (m.mine || isOdayga) && (
                  <span className={m.mine ? "[&_button]:text-white/80" : ""}>
                    <DeleteMessage groupId={groupId} messageId={m.id} mine={m.mine} />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      <ChatBox groupId={groupId} max={MAX_MESSAGE} />
    </div>
  );
}
