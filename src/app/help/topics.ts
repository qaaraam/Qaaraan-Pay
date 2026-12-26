import type { Key } from "@/i18n/en";

type Topic = { id: string; title: Key; questions: readonly (readonly [Key, Key])[] };

/** The Help page, in order. The words are in src/i18n. `feesOn` picks the answers about our own fees. */
export function helpTopics(feesOn: boolean): Topic[] {
  return [
    { id: "start", title: "help.t.start", questions: [["help.q.odayga", "help.a.odayga"], ["help.q.join", "help.a.join"], ["help.q.link", "help.a.link"], ["help.q.open", "help.a.open"], ["help.q.phone", "help.a.phone"], ["land.q8", "land.a8"]] },
    { id: "pay", title: "help.t.pay", questions: [["help.q.where", "help.a.where"], ["help.q.how", "help.a.how"], ["help.q.missing", "help.a.missing"], ["help.q.cash", "help.a.cash"], ["help.q.back", "help.a.back"]] },
    { id: "safe", title: "help.t.money", questions: [["land.q1", "land.a1"], ["land.q5", "land.a5"], ["help.q.trust", "help.a.trust"], ["help.q.change", "help.a.change"], ["land.q4", "land.a4"]] },
    { id: "private", title: "help.t.private", questions: [["help.q.other", "help.a.other"], ["help.q.members", "help.a.members"], ["help.q.staff", "help.a.staff"], ["help.q.chat", "help.a.chat"]] },
    {
      id: "price",
      title: "help.t.price",
      questions: [["land.q7", "land.a7"], ...(feesOn ? [] : ([["help.q.now", "help.a.now"]] as const)), ["help.q.stop", "help.a.stop"], ["help.q.late", "help.a.late"], ["help.q.refund", "help.a.refund"]],
    },
    { id: "login", title: "help.t.login", questions: [["help.q.email", "help.a.email"], ["help.q.password", "help.a.password"], ["help.q.lost", "help.a.lost"], ["help.q.newEmail", "help.a.newEmail"], ["help.q.close", "help.a.close"]] },
    { id: "head", title: "help.t.head", questions: [["land.q6", "land.a6"], ["help.q.wrong", "help.a.wrong"], ["help.q.hand", "help.a.hand"], ["help.q.gone", "help.a.gone"]] },
  ];
}
