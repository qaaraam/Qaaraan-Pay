"use client";
import { useActionState, useState } from "react";
import { deleteAccountAction, deleteRoleAction, giveRoleAction, headAction, lockAction, moveAction, noticeAction, roleAction, saveRoleAction, testEmailAction } from "./actions";
import { GRANTABLE, PERMISSION_TEXT, ROLE_LABEL } from "@/lib/roles";

const small = "min-h-11 rounded-lg px-3 py-2 font-semibold";

export function LockForm({ userId, locked }: { userId: string; locked: boolean }) {
  const [state, action, pending] = useActionState(lockAction, null);
  const [open, setOpen] = useState(false);

  if (locked)
    return (
      <form action={action} className="grid gap-1">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="lock" value="0" />
        <button className={`${small} border border-line hover:bg-soft`} disabled={pending}>
          Unlock
        </button>
        {state && <span className={state.ok ? "text-good" : "text-bad"}>{state.message}</span>}
      </form>
    );

  return open ? (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="lock" value="1" />
      <label className="text-sm font-semibold">
        Reason (saved in the access log)
        <input name="reason" required minLength={5} maxLength={200} className="mt-1 block min-h-11 w-64 rounded-lg border border-mute/50 px-3 text-[16px] font-normal" />
      </label>
      <p className="max-w-sm text-sm">They cannot sign in. Any £1 a month carries on. To stop it, remove them from the group.</p>
      <div className="flex gap-2">
        <button className={`${small} bg-bad text-white`} disabled={pending}>
          Lock account
        </button>
        <button type="button" className={`${small} border border-line`} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      {state && <span className={state.ok ? "text-good" : "text-bad"}>{state.message}</span>}
    </form>
  ) : (
    <button type="button" className={`${small} border border-line hover:bg-soft`} onClick={() => setOpen(true)}>
      Lock…
    </button>
  );
}

/** Deletes a person's account for good. The word has to be typed, so a tap by mistake does nothing. */
export function DeleteAccountForm({ userId, who, button = "Delete…" }: { userId: string; who: string; button?: string }) {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className={`${small} justify-self-start border border-bad text-bad hover:bg-bad-soft`} onClick={() => setOpen(true)}>
        {button}
      </button>
    );
  return (
    <form action={action} className="grid w-full gap-3 rounded-xl border-2 border-bad p-4">
      <input type="hidden" name="userId" value={userId} />
      <p className="font-bold break-words">Delete the account of {who}?</p>
      <p>This cannot be undone. Their name, email, login, messages and proof photos are removed, and any £1 a month stops. Their past payments stay in the group&apos;s statement as &quot;Former member&quot;. If they run a group with nobody else in it, that group is deleted too.</p>
      <label className="font-semibold">
        Reason (saved in the access log)
        <input name="reason" required minLength={5} maxLength={200} className="mt-1 block min-h-11 w-full rounded-lg border border-mute/50 px-3 font-normal" />
      </label>
      <label className="font-semibold">
        Type DELETE
        <input name="typed" required autoComplete="off" autoCapitalize="characters" maxLength={20} className="mt-1 block min-h-11 w-full rounded-lg border border-mute/50 px-3 font-normal" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={`${small} bg-bad text-white`} disabled={pending}>
          Delete for good
        </button>
        <button type="button" className={`${small} border border-line`} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      <Said state={state} />
    </form>
  );
}

type Choice = { id: string; name: string };
const pick = "min-h-11 w-full rounded-lg border border-mute/50 bg-white px-3 sm:w-auto";

function RoleOptions({ roles }: { roles: Choice[] }) {
  return (
    <>
      <option value="ADMIN">{ROLE_LABEL.ADMIN}</option>
      <option value="SUPPORT">{ROLE_LABEL.SUPPORT}</option>
      {roles.map((r) => (
        <option key={r.id} value={`custom:${r.id}`}>
          {r.name}
        </option>
      ))}
    </>
  );
}

const Said = ({ state }: { state: { ok: boolean; message: string } | null }) =>
  state && (
    <p role="status" className={`font-semibold ${state.ok ? "text-good" : "text-bad"}`}>
      {state.message}
    </p>
  );

export function RoleForm({ userId, role, roles }: { userId: string; role: string; roles: Choice[] }) {
  const [state, action, pending] = useActionState(roleAction, null);
  return (
    <form action={action} className="grid gap-1">
      <input type="hidden" name="userId" value={userId} />
      <div className="flex flex-wrap gap-2">
        {/* The key redraws the box after saving, so it shows the role the person has now. */}
        <select key={role} aria-label="Role" name="role" defaultValue={role} className={pick}>
          <RoleOptions roles={roles} />
          <option value="USER">No staff role</option>
        </select>
        <button className={`${small} border border-line hover:bg-soft`} disabled={pending}>
          Save role
        </button>
      </div>
      <Said state={state} />
    </form>
  );
}

export function GiveRoleForm({ roles, email }: { roles: Choice[]; email: string }) {
  const [state, action, pending] = useActionState(giveRoleAction, null);
  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-full font-semibold sm:w-80">
          Their email
          <input name="email" type="email" required defaultValue={email} className="mt-1 block min-h-11 w-full rounded-lg border border-mute/50 px-3 font-normal" />
        </label>
        <label className="w-full font-semibold sm:w-auto">
          Role
          <select name="role" className={`mt-1 block font-normal ${pick}`}>
            <RoleOptions roles={roles} />
          </select>
        </label>
        <button className={`${small} bg-brand px-5 text-white`} disabled={pending}>
          Give role
        </button>
      </div>
      <Said state={state} />
    </form>
  );
}

export function CustomRoleForm({ role }: { role?: { id: string; name: string; permissions: string[] } }) {
  const [state, action, pending] = useActionState(saveRoleAction, null);
  return (
    <form action={action} className="grid gap-4">
      {role && <input type="hidden" name="roleId" value={role.id} />}
      <label className="font-semibold">
        Role name
        <input name="name" required minLength={3} maxLength={30} defaultValue={role?.name} placeholder="For example: Payments helper" className="mt-1 block min-h-11 w-full rounded-lg border border-mute/50 px-3 font-normal sm:w-80" />
      </label>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 font-semibold">This role can</legend>
        {GRANTABLE.map((p) => (
          <label key={p} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-checked:border-brand has-checked:bg-soft">
            <input type="checkbox" name="permission" value={p} defaultChecked={role?.permissions.includes(p)} className="mt-0.5 size-5 shrink-0 accent-brand" />
            <span>
              <span className="block font-semibold">{PERMISSION_TEXT[p].label}</span>
              <span className="block text-sm text-mute">{PERMISSION_TEXT[p].help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <button className={`${small} justify-self-start bg-brand px-5 text-white`} disabled={pending}>
        {role ? "Save changes" : "Make this role"}
      </button>
      <Said state={state} />
    </form>
  );
}

export function DeleteRole({ roleId }: { roleId: string }) {
  const [state, action, pending] = useActionState(deleteRoleAction, null);
  return (
    <form action={action}>
      <input type="hidden" name="roleId" value={roleId} />
      <button className={`${small} border border-bad text-bad`} disabled={pending}>
        Delete this role
      </button>
      <Said state={state} />
    </form>
  );
}

const MOVES = {
  suspend: {
    button: "Suspend",
    group: "Nobody in the group can open it until you switch it back on. Nothing is deleted, and the £1 a month is not taken meanwhile. The group head gets an email and sees your reason.",
    member: "This member cannot open the group until you switch them back on. Their £1 a month carries on until they are removed or close their account. They get an email and see your reason.",
  },
  remove: {
    button: "Remove",
    group: "The group is taken off for everyone and members' £1 a month is cancelled. The records are kept, so you can bring it back, but members must then set up payment again. The group head gets an email and sees your reason.",
    member: "This member is taken out of the group and their £1 a month is cancelled. Their past payments stay in the group's statement. They get an email and see your reason.",
  },
} as const;

/** Suspend, remove or switch back on: one group, or one member of it. */
export function MoveForm({ groupId, membershipId = "", what, can }: { groupId: string; membershipId?: string; what: "group" | "member"; can: { suspend: boolean; remove: boolean; restore: boolean; back?: boolean } }) {
  const [state, action, pending] = useActionState(moveAction, null);
  const [asked, setOpen] = useState<"suspend" | "remove" | null>(null);
  // After it worked the button is no longer allowed, so the box closes by itself.
  const open = asked && can[asked] ? asked : null;
  const ids = (
    <>
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="membershipId" value={membershipId} />
    </>
  );

  if (open)
    return (
      <form action={action} className="grid gap-3 rounded-xl border-2 border-bad p-4">
        {ids}
        <input type="hidden" name="move" value={open} />
        <p className="font-bold">{MOVES[open].button} this {what}?</p>
        <p>{MOVES[open][what]}</p>
        <label className="font-semibold">
          Reason
          <input name="reason" required minLength={5} maxLength={200} placeholder="For example: the £10 was not paid" className="mt-1 block min-h-11 w-full rounded-lg border border-mute/50 px-3 font-normal" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={`${small} bg-bad text-white`} disabled={pending}>
            {MOVES[open].button} {what}
          </button>
          <button type="button" className={`${small} border border-line`} onClick={() => setOpen(null)}>
            Cancel
          </button>
        </div>
        <Said state={state} />
      </form>
    );

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        {can.restore && (
          <form action={action}>
            {ids}
            <input type="hidden" name="move" value="restore" />
            <button className={`${small} bg-brand text-white`} disabled={pending}>
              {can.back ? "Bring back" : "Switch back on"}
            </button>
          </form>
        )}
        {(["suspend", "remove"] as const).map(
          (m) =>
            can[m] && (
              <button key={m} type="button" className={`${small} border ${m === "remove" ? "border-bad text-bad" : "border-line"} hover:bg-soft`} onClick={() => setOpen(m)}>
                {MOVES[m].button} {what}…
              </button>
            ),
        )}
      </div>
      <Said state={state} />
    </div>
  );
}

/** On one member: choose them as the new group head. The change itself comes 7 days later. */
export function NewHeadForm({ groupId, membershipId, member }: { groupId: string; membershipId: string; member: string }) {
  const [state, action, pending] = useActionState(headAction, null);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className={`${small} justify-self-start border border-line hover:bg-soft`} onClick={() => setOpen(true)}>
        Make group head…
      </button>
    );
  return (
    <form action={action} className="grid gap-3 rounded-xl border-2 border-brand p-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="membershipId" value={membershipId} />
      <input type="hidden" name="step" value="start" />
      <p className="font-bold">Make {member} the group head?</p>
      <p>Only when the head cannot be reached. Check with more than one member first. The head and this member get an email, and the whole group sees it. The head has 7 days to stop it. Then you come back here and press Finish.</p>
      <label className="font-semibold">
        Reason (saved in the access log)
        <input name="reason" required minLength={5} maxLength={200} className="mt-1 block min-h-11 w-full rounded-lg border border-mute/50 px-3 font-normal" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={`${small} bg-brand text-white`} disabled={pending}>
          Start the 7 days
        </button>
        <button type="button" className={`${small} border border-line`} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      <Said state={state} />
    </form>
  );
}

/** While a new head is waiting: finish it once the 7 days are over, or stop it. */
export function HeadChangeButtons({ groupId, ready }: { groupId: string; ready: boolean }) {
  const [state, action, pending] = useActionState(headAction, null);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="membershipId" value="" />
      <div className="flex flex-wrap gap-2">
        {ready && (
          <button name="step" value="finish" className={`${small} bg-brand text-white`} disabled={pending}>
            Finish: make them the head
          </button>
        )}
        <button name="step" value="stop" className={`${small} border border-line bg-white hover:bg-soft`} disabled={pending}>
          Stop this change
        </button>
      </div>
      <Said state={state} />
    </form>
  );
}

export function TestEmailForm({ email, ready }: { email: string; ready: boolean }) {
  const [state, action, pending] = useActionState(testEmailAction, null);
  return (
    <form action={action} className="grid gap-2">
      <button className={`${small} bg-brand text-white disabled:opacity-50`} disabled={pending || !ready}>
        {pending ? "Sending…" : `Send a test email to ${email}`}
      </button>
      {state && <p role="status" className={`break-words ${state.ok ? "text-good" : "text-bad"}`}>{state.message}</p>}
    </form>
  );
}

export function NoticeForm({ ready, max }: { ready: boolean; max: number }) {
  const [state, action, pending] = useActionState(noticeAction, null);
  const [text, setText] = useState("");
  return (
    <form action={action} className="grid gap-2">
      <label htmlFor="notice" className="font-semibold">Message</label>
      <textarea id="notice" name="text" rows={3} maxLength={max} value={text} onChange={(e) => setText(e.target.value)} className="rounded-xl border border-line p-3" />
      <p className="text-sm text-mute">{text.length} / {max}</p>
      <button className={`${small} bg-brand text-white disabled:opacity-50`} disabled={pending || !ready || text.trim().length < 5}>
        {pending ? "Sending…" : "Send to everyone's phone"}
      </button>
      {state && <p role="status" className={`break-words ${state.ok ? "text-good" : "text-bad"}`}>{state.message}</p>}
    </form>
  );
}
