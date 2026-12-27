import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/seo";
import Link from "next/link";
import { LegalPage, Missing } from "@/components/legal";
import { OPERATOR } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("/privacy");
}

export default function PrivacyPage() {
  const who = OPERATOR.name ?? <Missing>business name to be added</Missing>;
  const email = OPERATOR.email ? <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a> : <Missing>email to be added</Missing>;
  return (
    <LegalPage title="Privacy policy">
      <p>
        This explains what Qaaraan Pay keeps about you, why, who else handles it, and your rights. We wrote it in plain words. If anything is
        unclear, write to us at {email}.
      </p>

      <h2>Who we are</h2>
      <p>
        Qaaraan Pay is run by {who}
        {OPERATOR.address ? `, ${OPERATOR.address}` : <>, <Missing>address to be added</Missing></>}. We decide how your data is used, so under
        UK data protection law we are the &quot;controller&quot;. ICO registration number:{" "}
        {OPERATOR.icoNumber ?? <Missing>to be added</Missing>}.
      </p>

      <h2>Qaaraan Pay never holds your money</h2>
      <p>
        Your group&apos;s savings stay in the group&apos;s own bank account. Qaaraan Pay only keeps a shared record of money in and out. The
        only money we take is our own fees, through Stripe.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li>
          <b>Your account:</b> your name, email address, password (stored scrambled, so nobody can read it) and your two-step login settings.
        </li>
        <li>
          <b>Your groups:</b> the group&apos;s name, purpose and goal; who is in it; the payments you make in and the proofs you send (amount,
          date, note and the photo or PDF); bank statement lines the odayga uploads; the group chat and private messages.
        </li>
        <li>
          <b>Invites:</b> when an odayga invites someone, their name and email address, so that only they can use the link. Only the odayga can
          see them. We delete them when the person joins, when the odayga switches the invite off, or after the invite runs out (14 days).
        </li>
        <li>
          <b>Payments for our fees:</b> whether you paid and until when. Your card details go straight to Stripe. We never see or keep them.
        </li>
        <li>
          <b>Security records:</b> when you sign in, from which internet address and device, and important actions such as changing your
          password. These help us stop people breaking into accounts.
        </li>
        <li>
          <b>Emails we send you:</b> a note of which reminders we sent, so you do not get the same one twice.
        </li>
        <li>
          <b>Calls you book:</b> the name, email address and note you type, and the time you chose. They are kept in our Cal.com calendar,
          not in the app.
        </li>
        <li>
          <b>Feedback you send us:</b> your message, the kind of page you came from and your email, so our staff can read it and answer.
          It is deleted when you close your account.
        </li>
      </ul>

      <h2>How we protect it</h2>
      <ul>
        <li>Each group&apos;s records are locked (encrypted) with that group&apos;s own key. Only members of the group can open its money, proofs and chat in the app.</li>
        <li>Our staff can never see a group&apos;s money, proofs or chat. They see accounts, security records and, for each group, a code, the
          group head&apos;s email and which of our fees are paid.</li>
        <li>Our management, and staff they choose, can also see a group&apos;s name and its members&apos; names, to find a group, help its members and
          stop misuse. Each time is recorded.</li>
        <li>Staff must use two-step login, and every staff action is recorded.</li>
        <li>Our emails never include your group&apos;s money, names or messages. They only tell you something happened and link to the app.</li>
      </ul>

      <h2>Who in your group sees what</h2>
      <ul>
        <li>When you join a group, you agree that everyone in it can see your name and every payment you make into it.</li>
        <li>Only you and the odayga can open the photo or PDF of your proof, because it may show your bank details.</li>
        <li>Everyone in the group can read the group chat. A private message is shown only to the sender and the member it is sent to.</li>
      </ul>

      <h2>Why we use your data (the law calls this the &quot;lawful basis&quot;)</h2>
      <ul>
        <li>
          <b>To run the service you signed up for</b> (contract): your account, your groups, the shared statement, the chat and our fees.
        </li>
        <li>
          <b>Your agreement</b> (consent): showing your name and payments to the rest of your group. You can take this back by leaving the
          group.
        </li>
        <li>
          <b>Keeping accounts safe</b> (legitimate interests): security records and stopping misuse.
        </li>
        <li>
          <b>The law</b> (legal obligation): keeping records of the fees we are paid, for tax.
        </li>
      </ul>
      <p>We do not sell your data, show you adverts or use your data to train AI.</p>

      <h2>Who else handles it</h2>
      <p>These companies work for us and may only use your data to provide their service to us:</p>
      <ul>
        <li>
          <b>Vercel</b> runs the app.
        </li>
        <li>
          <b>Prisma</b> runs the database where the records are stored (group records are encrypted before they get there).
        </li>
        <li>
          <b>Stripe</b> takes card payments for our fees.
        </li>
        <li>
          <b>Resend</b> sends our emails.
        </li>
        <li>
          <b>Cal.com</b> runs our call bookings.
        </li>
      </ul>
      <p>
        Some of these companies may store or reach data outside the UK, for example in the United States or the European Union. When that
        happens, they use the safeguards UK law requires, such as the UK&apos;s approved data transfer agreements.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account and your group records: until you close your account, or the group is closed.</li>
        <li>
          When you close your account, we remove your name, email, password and two-step login straight away. Your chat messages are
          wiped, and your proof photos and notes are deleted.
        </li>
        <li>
          Your past payments stay in your group&apos;s statement as &quot;Former member&quot;, so the group&apos;s totals stay right for the
          others. They no longer show who you are.
        </li>
        <li>Records of the fees we are paid: 6 years, because UK tax law requires it.</li>
        <li>Security records: kept to protect accounts. They hold no group money, names or messages.</li>
      </ul>

      <h2>Your rights</h2>
      <ul>
        <li>
          <b>See your data:</b> download a copy any time from your account page (&quot;Download my data&quot;).
        </li>
        <li>
          <b>Delete your data:</b> close your account from your account page.
        </li>
        <li>
          <b>Correct your data:</b> write to us at {email}. If a payment in your group is wrong, ask your odayga, who can correct it for everyone
          to see.
        </li>
        <li>
          <b>Object or limit how we use it:</b> write to us at {email}.
        </li>
        <li>
          <b>Complain:</b> please tell us first so we can put it right. You can also complain to the Information Commissioner&apos;s Office
          (ICO) at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a> or on 0303 123 1113.
        </li>
      </ul>
      <p>We answer requests within one month.</p>

      <h2>Age</h2>
      <p>You must be 18 or over to use Qaaraan Pay.</p>

      <h2>Cookies</h2>
      <p>
        We use only the cookies needed to keep you signed in safely. We do not use cookies for adverts or tracking, so we do not ask you to
        accept any.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a way that matters, we will tell you by email or in the app before the change starts. See also our{" "}
        <Link href="/terms">terms of use</Link>.
      </p>
    </LegalPage>
  );
}
