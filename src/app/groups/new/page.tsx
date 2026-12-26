import { billingOn } from "@/lib/billing";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { requireViewer } from "@/lib/dal";
import { isOdaygaSomewhere } from "@/lib/groups";
import { getT } from "@/i18n/server";
import { GroupDetailsForm } from "../group-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("newGroup.title") };
}

export default async function NewGroupPage() {
  const viewer = await requireViewer();
  if (await isOdaygaSomewhere(viewer.id)) redirect("/account");
  const t = await getT();

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <div>
        <h1 className="text-3xl leading-tight font-bold">{t("newGroup.title")}</h1>
        <p className="mt-2 text-mute">{t("newGroup.text")}</p>
      </div>
      {!viewer.twoFactorEnabled ? (
        <Alert>
          {t("newGroup.need2fa")}{" "}
          <Link href="/account/security?next=/groups/new" className="font-semibold underline">
            {t("newGroup.switchFirst")}
          </Link>
        </Alert>
      ) : (
        <>
          <Alert tone="info">{billingOn() ? t("newGroup.payNext") : t("newGroup.testFree")}</Alert>
          <GroupDetailsForm />
        </>
      )}
    </div>
  );
}
