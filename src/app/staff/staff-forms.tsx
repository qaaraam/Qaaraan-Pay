"use client";
import { useActionState, useState } from "react";
import { lockAction, roleAction, testEmailAction, noticeAction } from "./actions";
import { ASSIGNABLE_ROLES, ROLE_LABEL, type PlatformRole } from "@/lib/roles";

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

export function RoleForm({ userId, role }: { userId: string; role: PlatformRole }) {
  const [state, action, pending] = useActionState(roleAction, null);
  return (
    <form action={action} className="grid gap-1">
      <input type="hidden" name="userId" value={userId} />
      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`role-${userId}`}>
          Role
        </label>
        <select id={`role-${userId}`} name="role" defaultValue={role} className="min-h-11 rounded-lg border border-mute/50 px-2 text-[16px]">
          {ASSIGNABLE_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
        <button className={`${small} border border-line hover:bg-soft`} disabled={pending}>
          Save role
        </button>
      </div>
      {state && <span className={state.ok ? "text-good" : "text-bad"}>{state.message}</span>}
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
