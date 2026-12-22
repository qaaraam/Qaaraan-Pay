import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MAX_MESSAGE, markRead, readChat } from "@/lib/chat";
import { requireViewer } from "@/lib/dal";
import { loadGroup } from "@/lib/groups";
import { formatWhen } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { Avatar } from "@/components/ui";
import { ChatBox, ChatRefresher, DeleteMessage } from "../../chat-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("group.chat") };
}

export default async function ChatPage({ params }: PageProps<"/groups/[groupId]/chat">) {
  const viewer = await requireViewer();
  const { groupId } = await params;
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) notFound();
  const messages = await readChat(loaded);
  await markRead(loaded);
  const isOdayga = loaded.me.role === "ODAYGA";
  const t = await getT();
  const who = (name: string) => (name === "Former member" ? t("common.formerMember") : name);
  const deleted = (text: string) => (text === "Deleted by the sender" ? t("chat.deletedSender") : t("chat.removedOdayga"));

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <div>
        <Link href={`/groups/${groupId}`} className="inline-flex min-h-11 items-center font-semibold text-deep underline">
          ← {loaded.group.name}
        </Link>
        <h1 className="text-3xl font-bold">{t("group.chat")}</h1>
        <p className="text-mute">{t("chat.text")}</p>
      </div>
      <ChatRefresher />
      {messages.length === 0 ? (
        <p className="rounded-xl bg-soft p-4 text-mute">{t("chat.empty")}</p>
      ) : (
        <ol className="grid gap-3">
          {messages.map((m) => (
            <li key={m.id} className={`flex max-w-[85%] items-end gap-2 ${m.mine ? "flex-row-reverse justify-self-end" : "justify-self-start"}`}>
              {!m.mine && <Avatar name={who(m.who)} image={m.image} size={28} />}
              <div className={`grid gap-1 rounded-2xl p-3 ${m.mine ? "bg-deep text-white" : "bg-soft"}`}>
                <p className={`text-sm font-semibold ${m.mine ? "text-lime" : "text-deep"}`}>
                  {m.mine ? t("chat.you") : who(m.who)}
                  {m.fromOdayga && ` · ${t("chat.odayga")}`}
                </p>
                {m.text === null ? (
                  <p className="italic opacity-80">{m.deleted ? deleted(m.deleted) : ""}</p>
                ) : (
                  <p className="text-base break-words whitespace-pre-wrap">{m.text}</p>
                )}
                <div className="flex items-center justify-between gap-3">
                  <span className={`text-xs ${m.mine ? "text-white/80" : "text-mute"}`}>{formatWhen(m.at, t.lang)}</span>
                  {m.text !== null && (m.mine || isOdayga) && (
                    <span className={m.mine ? "[&_button]:text-white/80" : ""}>
                      <DeleteMessage groupId={groupId} messageId={m.id} mine={m.mine} />
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <ChatBox groupId={groupId} max={MAX_MESSAGE} />
    </div>
  );
}
