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
    <div className="mx-auto -mt-4 -mb-6 flex min-h-[calc(100dvh-11rem)] w-full max-w-3xl flex-col lg:mb-0 lg:min-h-[calc(100dvh-7rem)]">
      <div className="flex items-center gap-2 border-b border-line pb-2">
        <Link href={`/groups/${groupId}`} aria-label={loaded.group.name} className="grid size-10 shrink-0 place-items-center rounded-full text-xl font-bold text-deep hover:bg-soft">
          ←
        </Link>
        <Avatar name={loaded.group.name} size={36} />
        <div className="min-w-0 leading-tight">
          <h1 className="truncate font-bold text-deep">{loaded.group.name}</h1>
          <p className="text-xs text-mute">
            {t("group.chat")} · {t("group.membersTitle", { n: loaded.members.length })}
          </p>
        </div>
      </div>
      <ChatRefresher />
      <div className="flex flex-1 flex-col justify-end gap-2 py-3">
        <p className="mx-auto max-w-xs rounded-xl bg-soft px-3 py-1.5 text-center text-xs text-mute">{t("chat.text")}</p>
        {messages.length === 0 ? (
          <p className="py-4 text-center text-sm text-mute">{t("chat.empty")}</p>
        ) : (
          <ol className="grid gap-1.5">
            {messages.map((m) => (
              <li key={m.id} className={`flex max-w-[82%] items-end gap-1.5 ${m.mine ? "justify-self-end" : "justify-self-start"}`}>
                {!m.mine && <Avatar name={who(m.who)} image={m.image} size={28} />}
                <div className={`min-w-0 rounded-2xl px-3 py-1.5 ${m.mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-soft"}`}>
                  {!m.mine && (
                    <p className="text-xs font-bold text-brand">
                      {who(m.who)}
                      {m.fromOdayga && ` · ${t("chat.odayga")}`}
                    </p>
                  )}
                  {m.text === null ? (
                    <p className="text-sm italic opacity-80">{m.deleted ? deleted(m.deleted) : ""}</p>
                  ) : (
                    <p className="text-[0.9375rem] leading-snug break-words whitespace-pre-wrap">{m.text}</p>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <span className={`text-[0.6875rem] ${m.mine ? "text-white/80" : "text-mute"}`}>{formatWhen(m.at, t.lang)}</span>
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
      </div>
      <ChatBox groupId={groupId} max={MAX_MESSAGE} />
    </div>
  );
}
