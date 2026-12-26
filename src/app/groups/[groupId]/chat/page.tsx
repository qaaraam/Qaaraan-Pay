import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MAX_MESSAGE, canMessage, lastByChat, markRead, readChat, unreadByChat } from "@/lib/chat";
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
  // The group page explains why (not paid, or stopped by staff), or says "not found".
  if (!loaded) redirect(`/groups/${groupId}`);
  const asked = (await searchParams).to;
  // No choice yet: the list of chats. "everyone" is the group; otherwise one member.
  // A private chat with someone who is not here is "not found", never silently the group chat.
  if (asked !== undefined && asked !== "everyone" && (typeof asked !== "string" || !canMessage(loaded, asked))) notFound();
  const to = typeof asked === "string" && asked !== "everyone" ? asked : null;
  const others = loaded.members.filter((m) => m.membershipId !== loaded.me.membershipId);
  const person = others.find((m) => m.membershipId === to);
  const chatHref = `/groups/${groupId}/chat`;
  const isOdayga = loaded.me.role === "ODAYGA";
  const t = await getT();
  const who = (name: string) => (name === "Former member" ? t("common.formerMember") : name);
  const deleted = (text: string) => (text === "Deleted by the sender" ? t("chat.deletedSender") : t("chat.removedOdayga"));

  if (asked === undefined) {
    const [unread, last] = await Promise.all([unreadByChat(loaded), lastByChat(loaded)]);
    const rows = [
      { key: "everyone", name: t("chat.everyone"), image: undefined, avatar: loaded.group.name, last: last.group, count: unread.group },
      ...others
        .map((m) => ({ key: m.membershipId, name: who(m.name), image: m.image, avatar: who(m.name), last: last.people.get(m.membershipId) ?? null, count: unread.from.get(m.membershipId) ?? 0 }))
        // Newest conversation first, as in a phone's message app.
        .sort((a, b) => (b.last?.at.getTime() ?? 0) - (a.last?.at.getTime() ?? 0)),
    ];
    return (
      <div className="mx-auto grid w-full max-w-2xl gap-3">
        <ChatRefresher toEnd={false} />
        <div>
          <h1 className="text-xl font-extrabold break-words text-deep">{loaded.group.name}</h1>
          <p className="text-sm text-mute">{t("chat.people", { n: loaded.members.length })}</p>
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {rows.map((r) => (
            <li key={r.key}>
              <Link href={`${chatHref}?to=${r.key}`} className="flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-soft">
                <Avatar name={r.avatar} image={r.image} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-deep">{r.name}</span>
                  <span className="block truncate text-sm text-mute">
                    {r.last ? `${r.last.mine ? `${t("chat.you")}: ` : ""}${r.last.text ?? t("chat.deletedShort")}` : r.key === "everyone" ? t("chat.toGroup") : t("chat.tapToWrite")}
                  </span>
                </span>
                <span className="grid shrink-0 justify-items-end gap-1">
                  {r.last && <span className="text-xs text-mute">{formatWhen(r.last.at, t.lang)}</span>}
                  {r.count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-coral px-1 text-xs font-bold text-ink">{r.count}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {others.length === 0 && (
          <Link href={`/groups/${groupId}?view=members`} className="block rounded-xl bg-soft px-3 py-2 text-sm font-semibold text-deep underline">
            {t("chat.nobody")}
          </Link>
        )}
      </div>
    );
  }

  const messages = await readChat(loaded, to);
  await markRead(loaded, to);

  return (
    <div className="mx-auto -mt-4 -mb-6 flex min-h-[calc(100dvh-11rem)] w-full max-w-3xl flex-col lg:mb-0 lg:min-h-[calc(100dvh-7rem)]">
      <div className="flex items-center gap-2 border-b border-line pb-2">
        <Link href={chatHref} aria-label={t("chat.back")} className="grid size-10 shrink-0 place-items-center rounded-full text-xl font-bold text-deep hover:bg-soft">
          ←
        </Link>
        <Avatar name={person ? who(person.name) : loaded.group.name} image={person?.image} size={36} />
        <div className="min-w-0 leading-tight">
          <h1 className="truncate font-bold text-deep">{person ? who(person.name) : `${t("chat.everyone")} · ${loaded.group.name}`}</h1>
          <p className="text-xs text-mute">
            {person ? t("chat.private") : t("chat.people", { n: loaded.members.length })}
          </p>
        </div>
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
