import Link from "next/link";
import type { GroupSummary } from "@/lib/staff-groups";
import { Icon } from "./icons";
import { day, Empty, Pill, StatePill } from "./parts";

const cols = "lg:grid lg:grid-cols-[7rem_minmax(0,1.6fr)_minmax(0,1.3fr)_5rem_7rem_7rem_1.25rem] lg:items-center lg:gap-4";

/** Groups as a table on computers and as cards on phones. Tapping one opens it. */
export function GroupRows({ groups, empty }: { groups: GroupSummary[]; empty: string }) {
  if (!groups.length) return <Empty>{empty}</Empty>;
  return (
    <>
      <div aria-hidden className={`hidden border-b border-line px-5 py-3 text-sm font-semibold text-mute ${cols}`}>
        <span>Group</span><span>Group head</span><span>Payment</span><span>People</span><span>Opened</span><span>State</span><span />
      </div>
      <ul className="divide-y divide-line">
        {groups.map((g) => (
          <li key={g.id}>
            <Link href={`/staff/groups/${g.id}`} className={`relative flex flex-wrap items-center gap-x-3 gap-y-1.5 py-4 ps-4 pe-10 hover:bg-soft sm:ps-5 lg:py-3 lg:pe-5 ${cols}`}>
              <span className="text-lg font-bold lg:text-base">{g.code}</span>
              <span className="w-full break-all max-lg:text-mute lg:w-auto">{g.headEmail}</span>
              <span><Pill tone={g.payment.tone}>{g.payment.text}</Pill></span>
              <span className="text-mute">{g.people}<span className="lg:hidden"> {g.people === 1 ? "person" : "people"}</span></span>
              <span className="text-mute max-lg:hidden">{day(g.opened)}</span>
              <span><StatePill state={g.state} /></span>
              <Icon name="next" className="size-5 text-mute max-lg:absolute max-lg:end-4 max-lg:top-1/2 max-lg:-translate-y-1/2" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
