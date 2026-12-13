import { Alert } from "@/components/ui";
import { MONTHLY_PENCE, billingOn, type Access } from "@/lib/billing";
import { formatPounds } from "@/lib/groups";
import { PayButton } from "../billing-forms";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
const monthly = formatPounds(MONTHLY_PENCE);

/** What the member pays and when. Nothing shows while payments are off. */
export function BillingSection({ groupId, access, paid }: { groupId: string; access: Access; paid: string | undefined }) {
  if (!billingOn() || access.state === "odayga" || access.state === "off") {
    return paid === "1" ? <Alert tone="good">Thank you. Your payment went through.</Alert> : null;
  }
  return (
    <section className="grid gap-3 rounded-2xl border border-line p-6">
      <h2 className="text-2xl font-bold">Your {monthly} a month</h2>
      {paid === "1" && <Alert tone="good">Thank you. Your payment is set up.</Alert>}
      {paid === "0" && <Alert>The payment was not finished. You can try again.</Alert>}
      {access.state === "paid" && (
        <>
          <p>Paid until {day(access.until)}. Stripe takes {monthly} each month from your card.</p>
          <PayButton groupId={groupId} kind="manage" label="Change card or stop paying" variant="plain" />
        </>
      )}
      {access.state === "free" && (
        <>
          <p>
            Free until {day(access.until)}. After that it is {monthly} a month. Set it up now: nothing is taken before {day(access.until)}.
          </p>
          <PayButton groupId={groupId} kind="monthly" label={`Set up ${monthly} a month`} />
        </>
      )}
      {access.state === "due" && (
        <>
          <Alert>
            Your free time has ended. Pay {monthly} a month by {day(access.payBy)} to keep seeing the group. Your payments in the group are kept either way.
          </Alert>
          <PayButton groupId={groupId} kind="monthly" label={`Pay ${monthly} a month`} />
        </>
      )}
    </section>
  );
}

export function FeeSection({ groupId, paid }: { groupId: string; paid: string | undefined }) {
  return (
    <section className="grid gap-3 rounded-2xl border-2 border-deep p-6">
      <h2 className="text-2xl font-bold">Open your group: £10, once</h2>
      {paid === "0" && <Alert>The payment was not finished. You can try again.</Alert>}
      <p>
        Pay £10 once to open the group. Then you can invite people. Everyone gets the first month free, and the odayga never pays the{" "}
        {monthly} a month.
      </p>
      <PayButton groupId={groupId} kind="fee" label="Pay £10 with Stripe" />
    </section>
  );
}
