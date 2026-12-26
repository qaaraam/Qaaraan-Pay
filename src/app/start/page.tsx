import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/dal";
import { isStaff } from "@/lib/roles";

/** Where everyone lands after signing in: staff on the staff dashboard, everyone else on their account. */
export default async function StartPage() {
  redirect(isStaff(await requireViewer()) ? "/staff" : "/account");
}
