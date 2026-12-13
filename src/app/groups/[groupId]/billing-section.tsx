import { Alert } from "@/components/ui";
import { MONTHLY_PENCE, billingOn, type Access } from "@/lib/billing";
import { formatPounds } from "@/lib/groups";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { PayButton } from "../billing-forms";

const monthly = formatPounds(MONTHLY_PENCE);

/** What the member pays and when. Nothing shows while payments are off. */
export async function BillingSection({ groupId, access, paid }: { groupId: string; access: Access; paid: string | undefined }) {
  const t = await getT();
  const day = (d: Date) => formatDay(d, t.lang);
  if (!billingOn() || access.state === "odayga" || access.state === "off") {
    return paid === "1" ? <Alert tone="good">{t("bill.thanksWent")}</Alert> : null;
  }
  return (
    <section className="grid gap-3 rounded-2xl border border-line p-6">
      <h2 className="text-2xl font-bold">{t("bill.title", { monthly })}</h2>
      {paid === "1" && <Alert tone="good">{t("bill.thanksSet")}</Alert>}
      {paid === "0" && <Alert>{t("bill.notFinished")}</Alert>}
      {access.state === "paid" && (
        <>
          <p>{t("bill.paidUntil", { date: day(access.until), monthly })}</p>
          <PayButton groupId={groupId} kind="manage" label={t("bill.manage")} variant="plain" />
        </>
      )}
      {access.state === "free" && (
        <>
          <p>{t("bill.free", { date: day(access.until), monthly })}</p>
          <PayButton groupId={groupId} kind="monthly" label={t("bill.setUp", { monthly })} />
        </>
      )}
      {access.state === "due" && (
        <>
          <Alert>{t("bill.due", { monthly, date: day(access.payBy) })}</Alert>
          <PayButton groupId={groupId} kind="monthly" label={t("bill.pay", { monthly })} />
        </>
      )}
    </section>
  );
}

export async function FeeSection({ groupId, paid }: { groupId: string; paid: string | undefined }) {
  const t = await getT();
  return (
    <section className="grid gap-3 rounded-2xl border-2 border-deep p-6">
      <h2 className="text-2xl font-bold">{t("fee.title")}</h2>
      {paid === "0" && <Alert>{t("bill.notFinished")}</Alert>}
      <p>{t("fee.text", { monthly })}</p>
      <PayButton groupId={groupId} kind="fee" label={t("fee.button")} />
    </section>
  );
}
