"use client";
import { useActionState, useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import {
  createGroupAction,
  handOverAction,
  joinGroupAction,
  leaveGroupAction,
  newInviteAction,
  removeMemberAction,
  revokeInviteAction,
  updateGroupAction,
  type FormState,
} from "./actions";

function Message({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>;
}

const small = "min-h-11 rounded-lg px-3 py-2 font-semibold";

export function GroupDetailsForm({
  groupId,
  initial,
}: {
  groupId?: string;
  initial?: { name: string; purpose: string; goal: string };
}) {
  const [state, action, pending] = useActionState(groupId ? updateGroupAction : createGroupAction, null);
  return (
    <form action={action} className="grid gap-5">
      {groupId && <input type="hidden" name="groupId" value={groupId} />}
      <Field label="Group name" name="name" id="name" required minLength={3} maxLength={60} defaultValue={initial?.name} hint="For example: Mosque roof fund" />
      <label className="block font-semibold">
        What are you saving for?
        <textarea
          name="purpose"
          maxLength={300}
          rows={3}
          defaultValue={initial?.purpose}
          className="mt-1.5 block w-full rounded-lg border border-mute/50 bg-white px-3 py-2 text-[16px] font-normal"
        />
      </label>
      <Field
        label="Goal in pounds (optional)"
        name="goal"
        id="goal"
        inputMode="decimal"
        defaultValue={initial?.goal}
        hint="For example 2000. Leave it empty if there is no fixed amount."
      />
      <Message state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : groupId ? "Save changes" : "Open the group"}
      </Button>
    </form>
  );
}

export function InviteBox({ groupId, link, expires, uses }: { groupId: string; link: string | null; expires: string | null; uses: number }) {
  const [newState, newAction, newPending] = useActionState(newInviteAction, null);
  const [offState, offAction, offPending] = useActionState(revokeInviteAction, null);
  const [copied, setCopied] = useState(false);
  const whatsapp = link ? `https://wa.me/?text=${encodeURIComponent(`Join our savings group on Qaaraan Pay: ${link}`)}` : "";

  return (
    <div className="grid gap-3">
      {link ? (
        <>
          <p className="rounded-lg bg-soft p-3 font-mono text-sm break-all">{link}</p>
          <p className="text-sm text-mute">
            Works until {expires}. Used {uses} {uses === 1 ? "time" : "times"}. Anyone with this link can ask to join, so share it only with
            your group.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${small} inline-flex items-center border border-line hover:bg-soft`}>
              Share on WhatsApp
            </a>
          </div>
        </>
      ) : (
        <p className="text-mute">No invite link is working now.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <form action={newAction}>
          <input type="hidden" name="groupId" value={groupId} />
          <button className={`${small} border border-line hover:bg-soft`} disabled={newPending}>
            {link ? "Make a new link" : "Make an invite link"}
          </button>
        </form>
        {link && (
          <form action={offAction}>
            <input type="hidden" name="groupId" value={groupId} />
            <button className={`${small} border border-line hover:bg-soft`} disabled={offPending}>
              Switch the link off
            </button>
          </form>
        )}
      </div>
      <Message state={newState} />
      <Message state={offState} />
    </div>
  );
}

export function MemberActions({ groupId, membershipId, name }: { groupId: string; membershipId: string; name: string }) {
  const [open, setOpen] = useState<"none" | "remove" | "handover">("none");
  const [removeState, removeAction, removing] = useActionState(removeMemberAction, null);
  const [handState, handAction, handing] = useActionState(handOverAction, null);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${small} border border-line text-sm hover:bg-soft`} onClick={() => setOpen(open === "remove" ? "none" : "remove")}>
          Remove…
        </button>
        <button type="button" className={`${small} border border-line text-sm hover:bg-soft`} onClick={() => setOpen(open === "handover" ? "none" : "handover")}>
          Make odayga…
        </button>
      </div>
      {open === "remove" && (
        <form action={removeAction} className="grid gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="membershipId" value={membershipId} />
          <Field label={`Why are you removing ${name}?`} name="reason" id={`reason-${membershipId}`} required minLength={5} maxLength={300} hint="They can see this reason. Their past payments stay in the statement." />
          <Button type="submit" variant="danger" disabled={removing}>
            Remove {name}
          </Button>
        </form>
      )}
      {open === "handover" && (
        <form action={handAction} className="grid gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="membershipId" value={membershipId} />
          <p className="text-sm">
            {name} becomes the odayga and you become a member. They must have two-step login switched on.
          </p>
          <Button type="submit" disabled={handing}>
            Make {name} the odayga
          </Button>
        </form>
      )}
      <Message state={removeState} />
      <Message state={handState} />
    </div>
  );
}

export function LeaveGroup({ groupId }: { groupId: string }) {
  const [state, action, pending] = useActionState(leaveGroupAction, null);
  const [sure, setSure] = useState(false);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <label className="flex items-center gap-3">
        <input type="checkbox" className="h-6 w-6 accent-deep" checked={sure} onChange={(e) => setSure(e.target.checked)} />
        I want to leave this group. My past payments stay in its statement.
      </label>
      <Button type="submit" variant="plain" disabled={pending || !sure} className="justify-self-start">
        Leave the group
      </Button>
      <Message state={state} />
    </form>
  );
}

export function JoinForm({ token, groupName }: { token: string; groupName: string }) {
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
          I agree that everyone in <b>{groupName}</b> can see my name and every payment I make into the group. You can take this back by
          leaving the group. See our{" "}
          <a href="/privacy" target="_blank" className="font-semibold underline">
            privacy policy
          </a>
          .
        </span>
      </label>
      <Message state={state} />
      <Button type="submit" disabled={pending || !agree}>
        {pending ? "Joining…" : "Join the group"}
      </Button>
    </form>
  );
}
