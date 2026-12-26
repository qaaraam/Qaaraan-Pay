import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { allowed } from "@/lib/roles";
import { GROUP_FILTERS, listGroups, type GroupFilter } from "@/lib/staff-groups";
import { GroupRows } from "../group-rows";
import { Card, PageHead, Pager, SearchBox, Tabs } from "../parts";

export const metadata: Metadata = { title: "Groups" };

const LABEL: Record<GroupFilter, string> = { all: "All", paid: "Paid", unpaid: "Not paid", suspended: "Suspended", removed: "Removed" };

export default async function StaffGroupsPage({ searchParams }: PageProps<"/staff/groups">) {
  const viewer = await requireStaff("groups.view");
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const show = GROUP_FILTERS.find((f) => f === params.show) ?? "all";
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, counts, pages } = await listGroups(viewer, search, show, page);
  const link = (f: GroupFilter, p = 1) => `/staff/groups?${new URLSearchParams({ show: f, ...(search ? { q: search } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div className="grid gap-5">
      <PageHead title="Groups">
        <SearchBox label={allowed(viewer, "groups.names") ? "Group or person" : "Group code or email"} value={search} keep={{ show }} />
      </PageHead>
      <Tabs items={GROUP_FILTERS.map((f) => ({ href: link(f), label: `${LABEL[f]} (${counts[f]})`, on: f === show }))} />
      <Card flush><GroupRows groups={rows} empty="No groups here." /></Card>
      <Pager page={page} pages={pages} href={(p) => link(show, p)} />
    </div>
  );
}
