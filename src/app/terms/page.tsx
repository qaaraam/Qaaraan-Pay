import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/seo";
import Link from "next/link";
import { LegalPage, Missing } from "@/components/legal";
import { OPERATOR } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("/terms");
}

export default function TermsPage() {
  const who = OPERATOR.name ?? <Missing>business name to be added</Missing>;
  const email = OPERATOR.email ? <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> : <Missing>email to be added</Missing>;
  return (
    <LegalPage title="Terms of use">
      <p>
        These terms are the agreement between you and {who}, which runs Qaaraan Pay (&quot;we&quot;). By creating an account you agree to
        them. Please also read our <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>What Qaaraan Pay is</h2>
      <ul>
        <li>Qaaraan Pay is a shared record for a group that saves together for one goal.</li>
        <li>
          <b>It is not a bank and never holds, moves or looks after your savings.</b> Your group&apos;s money stays in the group&apos;s own bank
          account, which the group runs itself.
        </li>
        <li>We do not give financial advice.</li>
      </ul>

      <h2>Who can use it</h2>
      <ul>
        <li>You must be 18 or over and give your real name.</li>
        <li>One account per person. Keep your password and two-step login to yourself.</li>
      </ul>

      <h2>The odayga and the members</h2>
      <ul>
        <li>The odayga opens and runs one group. They must use two-step login.</li>
        <li>
          The odayga accepts or rejects proofs of payment, uploads the bank statement and corrects mistakes. Every correction is shown to the
          whole group.
        </li>
        <li>The odayga can remove a member, with a reason, and can hand the group over to another member.</li>
        <li>
          If the odayga can no longer be reached, a member can ask us for a new one. We check, tell the odayga by email and show it to the whole
          group. If the odayga does not answer within 7 days, we can make another member the odayga.
        </li>
        <li>Members send proof of what they pay in and can see the full statement.</li>
        <li>
          <b>The group&apos;s bank statement is the true record.</b> Qaaraan Pay shows what the group adds. If the two disagree, the app shows a
          warning, and the bank is right.
        </li>
      </ul>

      <h2>Our fees</h2>
      <ul>
        <li>
          <b>The odayga pays £10 once</b> to open a group. The group can invite members once it is paid.
        </li>
        <li>
          <b>Members pay £1 a month.</b> The first month is free for everyone who joins in the group&apos;s first month. Anyone who joins later
          pays from the day they join. The odayga never pays the £1.
        </li>
        <li>Payments are taken by card through Stripe.</li>
        <li>
          If a monthly payment fails, you keep access for 7 days. After that, your access is paused until you pay. Your records are kept.
        </li>
        <li>
          <b>Stopping:</b> you can stop the £1 a month any time from the app. It stops at the end of the month you have paid for. It also
          stops by itself when you leave the group, are removed or become the odayga. We do not
          refund part of a month.
        </li>
        <li>
          <b>Refund of the £10:</b> if you change your mind within 14 days of paying and nobody has joined your group yet, write to us at{" "}
          {email} and we will refund it in full.
        </li>
        <li>If we change our prices, we will tell you at least 30 days before. You can stop before the new price starts.</li>
      </ul>

      <h2>Using it fairly</h2>
      <p>You must not:</p>
      <ul>
        <li>upload false proof, or change records to mislead your group;</li>
        <li>use the chat to harass, threaten or cheat anyone;</li>
        <li>use Qaaraan Pay for anything illegal, including hiding where money came from;</li>
        <li>try to get into other people&apos;s accounts or groups, or break the app.</li>
      </ul>
      <p>
        If you do, we may pause or close your account, or suspend or remove a member or a group. We may also suspend or remove a group when our
        fees are not paid. The group&apos;s records are kept, and we do not take the £1 a month while a
        whole group is suspended. <b>If only your place or your account is suspended or locked, your £1 a month carries on</b> until you stop it, you
        are removed or your account is closed. You can ask us at {email} to stop it. Unless it would be unsafe or against the law, we will tell you why and you can reply.
      </p>

      <h2>Your content</h2>
      <p>
        What you upload and write stays yours. You let us store it and show it to your group, only so that Qaaraan Pay works. You must have the
        right to upload it.
      </p>

      <h2>Problems and our responsibility</h2>
      <ul>
        <li>We work hard to keep Qaaraan Pay running, correct and safe, but it may sometimes be unavailable.</li>
        <li>
          We are not responsible for agreements between members, or for money paid, owed or lost between people in a group. Settle these within
          your group.
        </li>
        <li>
          If we break these terms, we are responsible for loss you could have expected, up to the fees you paid us in the last 12 months.
        </li>
        <li>
          Nothing here limits our responsibility where the law does not allow it, such as for death or injury caused by our negligence, or for
          fraud. Nothing here takes away your rights as a consumer.
        </li>
      </ul>

      <h2>Closing your account</h2>
      <p>
        You can close your account any time from your account page. What we keep and remove is explained in our{" "}
        <Link href="/privacy">privacy policy</Link>. We may close an account that breaks these terms, as set out above.
      </p>

      <h2>Changes to these terms</h2>
      <p>If we change these terms in a way that matters, we will tell you at least 30 days before. If you do not agree, you can close your account.</p>

      <h2>Law and complaints</h2>
      <ul>
        <li>Please tell us first if something goes wrong, at {email}. We will try to put it right.</li>
        <li>
          These terms are under the law of England and Wales. If you live in Scotland or Northern Ireland, you can also bring a claim in your
          own courts.
        </li>
      </ul>
    </LegalPage>
  );
}
