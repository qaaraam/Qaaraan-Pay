"use client";
import { useActionState, useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { useT } from "@/i18n/client";
import { rich } from "@/i18n/rich";
import {
  cancelInviteAction,
  createGroupAction,
  handOverAction,
  joinGroupAction,
  keepHeadAction,
  leaveGroupAction,
  newInviteAction,
  removeMemberAction,
  updateGroupAction,
  type FormState,
} from "./actions";

function Message({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>;
}

const small = "min-h-11 rounded-full px-5 py-2 font-bold";

export function GroupDetailsForm({
  groupId,
  initial,
}: {
  groupId?: string;
  initial?: { name: string; purpose: string; goal: string };
}) {
  const t = useT();
  const [state, action, pending] = useActionState(groupId ? updateGroupAction : createGroupAction, null);
  return (
    <form action={action} className="grid gap-5">
      {groupId && <input type="hidden" name="groupId" value={groupId} />}
      <Field label={t("gf.name")} name="name" id="name" required minLength={3} maxLength={60} defaultValue={initial?.name} hint={t("gf.nameHint")} />
      <label className="block font-semibold">
        {t("gf.purpose")}
        <textarea
          name="purpose"
          maxLength={300}
          rows={3}
          defaultValue={initial?.purpose}
          className="mt-1.5 block w-full rounded-3xl border border-mute/40 bg-soft focus:bg-white px-4 py-3 text-base font-normal"
        />
      </label>
      <Field
        label={t("gf.goal")}
        name="goal"
        id="goal"
        inputMode="decimal"
        defaultValue={initial?.goal}
        hint={t("gf.goalHint")}
      />
      <Message state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? t("common.saving") : groupId ? t("gf.save") : t("gf.open")}
      </Button>
    </form>
  );
}

/** The odayga writes who the invite is for. What they typed stays if the server says no. */
export function InviteForm({ groupId }: { groupId: string }) {
  const t = useT();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await newInviteAction(prev, form);
    if (result?.ok) {
      setName("");
      setEmail("");
    }
    return result;
  }, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <Field label={t("inv.name")} name="name" id="invite-name" required minLength={2} maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <Field
        label={t("inv.email")}
        name="email"
        id="invite-email"
        type="email"
        required
        maxLength={200}
        autoComplete="off"
        hint={t("inv.emailHint")}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Message state={state} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? t("inv.sending") : t("inv.send")}
      </Button>
    </form>
  );
}

/** One invite nobody has used yet: share it again, or switch it off. */
export function WaitingInvite({ groupId, invite }: { groupId: string; invite: { id: string; name: string; email: string; link: string; until: string } }) {
  const t = useT();
  const [state, action, pending] = useActionState(cancelInviteAction, null);
  const [copied, setCopied] = useState(false);
  const { name, email, link } = invite;
  const text = t("inv.whatsapp", { name, email, link });
  const look = `${small} inline-flex items-center border border-line bg-white text-sm hover:bg-lime`;
  return (
    <li className="grid gap-2 rounded-xl bg-soft p-3">
      <div className="min-w-0">
        <p className="font-semibold break-words">{name}</p>
        <p className="text-sm break-all text-mute">{email}</p>
        <p className="text-sm text-mute">{t("inv.until", { date: invite.until })}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={look}>
          {t("inv.share")}
        </a>
        <button
          type="button"
          className={look}
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }}
        >
          {copied ? t("inv.copied") : t("inv.copy")}
        </button>
        <form action={action}>
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="inviteId" value={invite.id} />
          <button className={look} disabled={pending}>
            {t("inv.off")}
          </button>
        </form>
      </div>
      {!state?.ok && <Message state={state} />}
    </li>
  );
}

export function MemberActions({ groupId, membershipId, name }: { groupId: string; membershipId: string; name: string }) {
  const t = useT();
  const [open, setOpen] = useState<"none" | "remove" | "handover">("none");
  const [removeState, removeAction, removing] = useActionState(removeMemberAction, null);
  const [handState, handAction, handing] = useActionState(handOverAction, null);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${small} border border-line text-sm hover:bg-soft`} onClick={() => setOpen(open === "remove" ? "none" : "remove")}>
          {t("ma.remove")}
        </button>
        <button type="button" className={`${small} border border-line text-sm hover:bg-soft`} onClick={() => setOpen(open === "handover" ? "none" : "handover")}>
          {t("ma.makeOdayga")}
        </button>
      </div>
      {open === "remove" && (
        <form action={removeAction} className="grid gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="membershipId" value={membershipId} />
          <Field label={t("ma.why", { name })} name="reason" id={`reason-${membershipId}`} required minLength={5} maxLength={300} hint={t("ma.whyHint")} />
          <Button type="submit" variant="danger" disabled={removing}>
            {t("ma.removeBtn", { name })}
          </Button>
        </form>
      )}
      {open === "handover" && (
        <form action={handAction} className="grid gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="membershipId" value={membershipId} />
          <p className="text-sm">{t("ma.handText", { name })}</p>
          <Button type="submit" disabled={handing}>
            {t("ma.handBtn", { name })}
          </Button>
        </form>
      )}
      <Message state={removeState} />
      <Message state={handState} />
    </div>
  );
}

/** For an odayga our staff were told is gone. */
export function KeepHead({ groupId }: { groupId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(keepHeadAction, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <p>{t("head.still")}</p>
      <Button type="submit" disabled={pending}>
        {t("head.keep")}
      </Button>
      <Message state={state} />
    </form>
  );
}

export function LeaveGroup({ groupId }: { groupId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(leaveGroupAction, null);
  const [sure, setSure] = useState(false);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <label className="flex items-center gap-3">
        <input type="checkbox" className="h-6 w-6 accent-deep" checked={sure} onChange={(e) => setSure(e.target.checked)} />
        {t("leave.sure")}
      </label>
      <Button type="submit" variant="plain" disabled={pending || !sure} className="justify-self-start">
        {t("leave.button")}
      </Button>
      <Message state={state} />
    </form>
  );
}

export function JoinForm({ token, groupName }: { token: string; groupName: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(joinGroupAction, null);
  const [agree, setAgree] = useState(false);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="token" value={token} />
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name="consent"
          value="yes"
          className="mt-0.5 h-6 w-6 shrink-0 accent-deep"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
        />
        <span>
          {rich(t("jf.agree"), {
            group: <b>{groupName}</b>,
            privacy: (
              <a href="/privacy" target="_blank" className="font-semibold underline">
                {t("signUp.privacy")}
              </a>
            ),
          })}
        </span>
      </label>
      <Message state={state} />
      <Button type="submit" disabled={pending || !agree}>
        {pending ? t("jf.busy") : t("jf.button")}
      </Button>
    </form>
  );
}
