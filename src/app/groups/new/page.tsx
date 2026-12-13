import { billingOn } from "@/lib/billing";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { isOdaygaSomewhere } from "@/lib/groups";
import { GroupDetailsForm } from "../group-forms";

export const metadata: Metadata = { title: "Open a group" };

export default async function NewGroupPage() {
  const viewer = await requireViewer();
  if (await isOdaygaSomewhere(viewer.id)) redirect("/account");

  return (
    <div className="grid max-w-xl gap-6">
      <div>
        <h1 className="text-4xl leading-tight font-bold">Open a group</h1>
        <p className="mt-2 text-mute">
          You become the group&apos;s odayga: you invite people, check their proof of payment and upload the bank statements. Each odayga
          runs one group.
        </p>
      </div>
      {!viewer.twoFactorEnabled ? (
        <Alert>
          An odayga must use two-step login, because you look after everyone&apos;s records.{" "}
          <Link href="/account/security" className="font-semibold underline">
            Switch it on first
          </Link>
        </Alert>
      ) : (
        <>
          <Alert tone="info">
            {billingOn()
              ? "Fill this in first. On the next page you pay £10 once with Stripe, then you can invite people."
              : "Test version: the £10 to open a group is not charged."}
          </Alert>
          <GroupDetailsForm />
        </>
      )}
    </div>
  );
}
