import { ButtonLink } from "@/components/ui";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col bg-deep text-white">
      <div className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-4 py-12 md:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="mb-4 text-xl font-bold">Qaaraan Pay</p>
          <h1 className="text-4xl leading-[1.05] font-bold sm:text-5xl">Save together. See every pound.</h1>
          <p className="mt-5 max-w-xl text-lg text-lime">
            Your group saves for one goal. Everyone sees the same statement: money in, money out and what is left.
            The money stays in your group&apos;s own bank account.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/sign-up" className="!bg-lime !text-ink">
              Create an account
            </ButtonLink>
            <ButtonLink href="/sign-in" variant="plain">
              Sign in
            </ButtonLink>
          </div>
        </div>
        <ul className="grid gap-3 rounded-2xl bg-lime p-6 text-ink">
          {[
            ["Private", "Only your group can open your group's records. Qaaraan Pay staff cannot."],
            ["Honest", "Payments are added from proof and bank statements. Every change is shown."],
            ["Safe sign-in", "Strong passwords and two-step login with a code from your phone."],
          ].map(([title, text]) => (
            <li key={title}>
              <b className="block text-lg">{title}</b>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
