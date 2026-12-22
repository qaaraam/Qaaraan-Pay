import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MAX_MESSAGE, canMessage, markRead, readChat, unreadByChat } from "@/lib/chat";
import { requireViewer } from "@/lib/dal";
import { loadGroup } from "@/lib/groups";
import { formatWhen } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { Avatar } from "@/components/ui";
import { ChatBox, ChatProvider, ChatRefresher, MessageMenu } from "../../chat-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("group.chat") };
}

export default async function ChatPage({ params, searchParams }: PageProps<"/groups/[groupId]/chat">) {
  const viewer = await requireViewer();
  const { groupId } = await params;
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) notFound();
  const asked = (await searchParams).to;
  // A private chat with someone who is not here is "not found", never silently the group chat.
  if (asked !== undefined && (typeof asked !== "string" || !canMessage(loaded, asked))) notFound();
  const to = asked ?? null;
  const messages = await readChat(loaded, to);
  await markRead(loaded, to);
  const unread = await unreadByChat(loaded);
  const others = loaded.members.filter((m) => m.membershipId !== loaded.me.membershipId);
  const person = others.find((m) => m.membershipId === to);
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
        <Avatar name={person ? who(person.name) : loaded.group.name} image={person?.image} size={36} />
        <div className="min-w-0 leading-tight">
          <h1 className="truncate font-bold text-deep">{person ? who(person.name) : loaded.group.name}</h1>
          <p className="text-xs text-mute">
            {person ? t("chat.private") : `${t("group.chat")} · ${t("group.membersTitle", { n: loaded.members.length })}`}
          </p>
        </div>
      </div>
      <div className="border-b border-line py-2">
        <p className="pb-1 text-xs font-bold text-mute">{t("chat.sendTo")}</p>
        <nav aria-label={t("chat.choose")} className="flex gap-2 overflow-x-auto">
          {[null, ...others].map((m) => {
            const id = m?.membershipId ?? null;
            const on = id === to;
            const count = id === null ? unread.group : (unread.from.get(id) ?? 0);
            return (
              <Link
                key={id ?? "group"}
                href={id ? `/groups/${groupId}/chat?to=${id}` : `/groups/${groupId}/chat`}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line text-deep"}`}
              >
                <Avatar name={m ? who(m.name) : loaded.group.name} image={m?.image} size={28} />
                <span className="max-w-32 truncate">{m ? who(m.name) : t("chat.everyone")}</span>
                {count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-coral px-1 text-xs font-bold text-ink">{count}</span>}
              </Link>
            );
          })}
        </nav>
        {others.length === 0 && (
          <Link href={`/groups/${groupId}?view=members`} className="mt-2 block rounded-xl bg-soft px-3 py-2 text-sm font-semibold text-deep underline">
            {t("chat.nobody")}
          </Link>
        )}
      </div>
      <ChatRefresher />
      <ChatProvider key={to ?? "group"}>
      <div className="flex flex-1 flex-col justify-end gap-2 py-3">
        <p className="mx-auto max-w-xs rounded-xl bg-soft px-3 py-1.5 text-center text-xs text-mute">{person ? t("chat.privateText", { name: who(person.name) }) : t("chat.text")}</p>
        {messages.length === 0 ? (
          <p className="py-4 text-center text-sm text-mute">{person ? t("chat.privateEmpty") : t("chat.empty")}</p>
        ) : (
          <ol className="grid gap-1.5">
            {messages.map((m) => (
              <li key={m.id} className={`flex max-w-[82%] items-end gap-1.5 ${m.mine ? "justify-self-end" : "justify-self-start"}`}>
                {!m.mine && <Avatar name={who(m.who)} image={m.image} size={28} />}
                <div className={`min-w-0 rounded-2xl px-3 py-1.5 ${m.mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-soft"}`}>
                  {!m.mine && !person && (
                    <p className="text-xs font-bold text-brand">
                      {who(m.who)}
                      {m.fromOdayga && ` · ${t("chat.odayga")}`}
                    </p>
                  )}
                  {m.reply && (
                    <div className={`mb-1 rounded-lg border-l-4 px-2 py-1 text-xs ${m.mine ? "border-white/70 bg-white/15" : "border-brand bg-white"}`}>
                      <p className="font-bold">{who(m.reply.who)}</p>
                      <p className="line-clamp-2 break-words">{m.reply.text ?? t("chat.deletedShort")}</p>
                    </div>
                  )}
                  {m.text === null ? (
                    <p className="text-sm italic opacity-80">{m.deleted ? deleted(m.deleted) : ""}</p>
                  ) : (
                    <p className="text-[0.9375rem] leading-snug break-words whitespace-pre-wrap">{m.text}</p>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <span className={`text-[0.6875rem] ${m.mine ? "text-white/80" : "text-mute"}`}>
                      {m.edited && `${t("chat.edited")} · `}
                      {formatWhen(m.at, t.lang)}
                    </span>
                    {m.text !== null && (
                      <MessageMenu
                        groupId={groupId}
                        messageId={m.id}
                        who={who(m.who)}
                        text={m.text}
                        mine={m.mine}
                        canEdit={m.canEdit}
                        canDelete={m.mine || (isOdayga && !person)}
                        isPrivate={!!person}
                      />
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      <ChatBox groupId={groupId} max={MAX_MESSAGE} to={to} toName={person ? who(person.name) : ""} />
      </ChatProvider>
    </div>
  );
}
