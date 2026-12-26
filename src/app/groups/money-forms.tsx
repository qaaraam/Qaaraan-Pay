"use client";
import { startTransition, useActionState, useState } from "react";
import { Sheet } from "@/components/sheet";
import { Alert, Button, Field } from "@/components/ui";
import { useT } from "@/i18n/client";
import { rich } from "@/i18n/rich";
import type { FormState } from "./actions";
import { askToPayAction, cancelMoneyOutAction, undoProofAction, closeAskAction, correctEntryAction, decideProofAction, moneyOutAction, removeStatementAction, submitProofAction } from "./money-actions";

function Message({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>;
}

const small = "min-h-11 rounded-full px-5 py-2 font-bold";
const input = "mt-1.5 block w-full rounded-3xl border border-mute/40 bg-soft focus:bg-white px-4 py-3 text-base font-normal";
const MAX_SIDE = 2000;
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Phone photos are often 5-10 MB. This redraws a photo at most 2000 px wide as a JPEG,
 * which also removes hidden details such as where the photo was taken. PDFs are sent as they are.
 */
async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });

export function ProofForm({ groupId, reference }: { groupId: string; reference: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(submitProofAction, null);
  const [preparing, setPreparing] = useState(false);
  const [fileError, setFileError] = useState("");
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setFileError("");
        const form = new FormData(event.currentTarget);
        const picked = form.get("file");
        if (!(picked instanceof File) || picked.size === 0) {
          setFileError(t("pf.errFile"));
          return;
        }
        setPreparing(true);
        const file = await shrinkPhoto(picked);
        setPreparing(false);
        if (file.size > MAX_BYTES) {
          setFileError(t("pf.errBig"));
          return;
        }
        form.set("file", file);
        startTransition(() => action(form));
      }}
    >
      <input type="hidden" name="groupId" value={groupId} />
      <Reference reference={reference} />
      <label className="block font-semibold">
        {t("pf.amount")}
        <span className="mt-1.5 flex items-center gap-2 rounded-2xl border border-mute/40 bg-white px-4 focus-within:border-brand">
          <span aria-hidden className="text-2xl font-bold text-mute">£</span>
          <input name="amount" id="proof-amount" inputMode="decimal" required placeholder="0.00" className="min-h-14 w-full min-w-0 text-2xl font-bold outline-none" />
        </span>
        <span className="mt-1 block text-sm font-normal text-mute">{t("pf.amountHint")}</span>
      </label>
      <Field label={t("pf.date")} name="paidOn" id="proof-date" type="date" required defaultValue={today()} max={today()} />
      <label className="block font-semibold">
        {t("pf.file")}
        <input
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/heic,image/webp,application/pdf"
          required
          className="mt-1.5 block w-full min-w-0 rounded-2xl border-2 border-dashed border-mute/40 bg-soft p-3 text-sm font-normal file:mr-3 file:rounded-full file:border-0 file:bg-deep file:px-4 file:py-2 file:font-bold file:text-white"
        />
        <span className="mt-1 block text-sm font-normal text-mute">{t("pf.fileHint")}</span>
      </label>
      <Field label={t("pf.note")} name="note" id="proof-note" maxLength={200} hint={t("pf.noteHint")} />
      {fileError && <Alert>{fileError}</Alert>}
      <Message state={state} />
      <Button type="submit" disabled={pending || preparing}>
        {preparing ? t("pf.preparing") : pending ? t("pf.sending") : t("pf.send")}
      </Button>
    </form>
  );
}

/** The member's bank reference, large and easy to copy into their bank app. */
function Reference({ reference }: { reference: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl bg-soft p-4">
      <p className="text-sm text-mute">{rich(t("pf.payInto"), { ref: <strong>{reference}</strong> })}</p>
      <p className="mt-3 text-xs font-semibold text-mute">{t("pf.yourRef")}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-2xl font-bold tracking-wider text-deep">{reference}</span>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(reference).then(() => setCopied(true), () => {})}
          className="min-h-10 shrink-0 rounded-full bg-deep px-4 text-sm font-bold text-white"
        >
          {copied ? t("pf.copied") : t("pf.copy")}
        </button>
      </div>
    </div>
  );
}

export function MoneyOutForm({ groupId }: { groupId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(moneyOutAction, null);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      <p className="rounded-2xl bg-soft p-3 text-sm text-mute">{t("money.outHint")}</p>
      <Field label={t("pf.amount")} name="amount" id="out-amount" inputMode="decimal" required placeholder="0.00" />
      <Field label={t("mo.date")} name="paidOn" id="out-date" type="date" required defaultValue={today()} max={today()} />
      <Field label={t("mo.what")} name="what" id="out-what" required minLength={2} maxLength={140} hint={t("mo.whatHint")} />
      <Message state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? t("common.saving") : t("mo.save")}
      </Button>
    </form>
  );
}

export function AskForm({ groupId, members }: { groupId: string; members: { membershipId: string; name: string }[] }) {
  const t = useT();
  const [some, setSome] = useState(false);
  const [state, action, pending] = useActionState(askToPayAction, null);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      <p className="rounded-2xl bg-soft p-3 text-sm text-mute">{t("ask.hint")}</p>
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-semibold">{t("ask.who")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {[false, true].map((choose) => (
            <label key={String(choose)} className="flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-line bg-white px-3 text-center text-sm font-bold text-deep has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
              <input type="radio" name="who" value={choose ? "some" : "everyone"} checked={some === choose} onChange={() => setSome(choose)} className="sr-only" />
              {t(choose ? "ask.some" : "ask.everyone")}
            </label>
          ))}
        </div>
        {some && (
          <>
            {members.length === 0 ? (
              <p className="text-sm text-mute">{t("ask.noMembers")}</p>
            ) : (
              <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-white">
                {members.map((m) => (
                  <li key={m.membershipId}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4">
                      <input type="checkbox" name="to" value={m.membershipId} className="size-5 shrink-0 accent-brand" />
                      <span className="min-w-0 break-words">{m.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-mute">{t("ask.someHint")}</p>
          </>
        )}
      </fieldset>
      <Field label={`${t("ask.amount")} (£)`} name="amount" id="ask-amount" inputMode="decimal" required placeholder="0.00" />
      <Field label={t("ask.what")} name="what" id="ask-what" required minLength={2} maxLength={140} hint={t("ask.whatHint")} />
      <Field label={t("ask.due")} name="dueOn" id="ask-due" type="date" min={today()} />
      <Message state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? t("common.saving") : t("ask.send")}
      </Button>
    </form>
  );
}

export function CloseAsk({ groupId, askId }: { groupId: string; askId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(closeAskAction, null);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-sm font-semibold text-mute underline">
        {t("ask.remove")}
      </button>
      {asking && (
        <Sheet title={t("ask.removeSure")} onClose={() => setAsking(false)}>
          <Message state={state} />
          <form action={action} className="grid">
            <input type="hidden" name="groupId" value={groupId} />
            <input type="hidden" name="askId" value={askId} />
            <button type="submit" disabled={pending} className="min-h-12 rounded-2xl bg-bad px-4 font-bold text-white">
              {pending ? t("common.saving") : t("st.remove")}
            </button>
          </form>
          <button type="button" onClick={() => setAsking(false)} className="min-h-12 rounded-2xl border border-line px-4 font-bold text-deep">
            {t("common.cancel")}
          </button>
        </Sheet>
      )}
    </>
  );
}

export function CancelMoneyOut({ groupId, entryId }: { groupId: string; entryId: string }) {
  const t = useT();
  return <CancelLine groupId={groupId} entryId={entryId} run={cancelMoneyOutAction} button={t("mo.cancel")} question={t("mo.confirm")} />;
}

/** For a proof accepted by mistake, until the bank shows the payment. */
export function UndoProof({ groupId, entryId }: { groupId: string; entryId: string }) {
  const t = useT();
  return <CancelLine groupId={groupId} entryId={entryId} run={undoProofAction} button={t("undo.button")} question={t("undo.confirm")} />;
}

function CancelLine({ groupId, entryId, run, button, question }: { groupId: string; entryId: string; run: typeof cancelMoneyOutAction; button: string; question: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(run, null);
  const [asking, setAsking] = useState(false);
  const confirmCancel = () => {
    const data = new FormData();
    data.set("groupId", groupId);
    data.set("entryId", entryId);
    startTransition(() => action(data));
  };
  return (
    <div>
      <button type="button" onClick={() => setAsking(true)} className="min-h-11 font-semibold text-bad underline">
        {button}
      </button>
      {asking && (
        <Sheet title={question} onClose={() => setAsking(false)}>
          <Message state={state} />
          <button type="button" disabled={pending} onClick={confirmCancel} className="min-h-12 rounded-2xl bg-bad px-4 font-bold text-white">
            {pending ? t("common.saving") : button}
          </button>
          <button type="button" onClick={() => setAsking(false)} className="min-h-12 rounded-2xl border border-line px-4 font-bold text-deep">
            {t("common.cancel")}
          </button>
        </Sheet>
      )}
    </div>
  );
}

/** For a statement that was read wrongly or came from another account. */
export function RemoveStatement({ groupId, statementId }: { groupId: string; statementId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(removeStatementAction, null);
  const [asking, setAsking] = useState(false);
  const confirmRemove = () => {
    const data = new FormData();
    data.set("groupId", groupId);
    data.set("statementId", statementId);
    startTransition(() => action(data));
  };
  return (
    <div className="text-center">
      <button type="button" onClick={() => setAsking(true)} className="min-h-11 font-semibold text-bad underline">
        {t("rs.button")}
      </button>
      {asking && (
        <Sheet title={t("rs.title")} onClose={() => setAsking(false)}>
          <p className="text-sm text-mute">{t("rs.text")}</p>
          <Message state={state} />
          <button type="button" disabled={pending} onClick={confirmRemove} className="min-h-12 rounded-2xl bg-bad px-4 font-bold text-white">
            {pending ? t("common.saving") : t("rs.button")}
          </button>
          <button type="button" onClick={() => setAsking(false)} className="min-h-12 rounded-2xl border border-line px-4 font-bold text-deep">
            {t("common.cancel")}
          </button>
        </Sheet>
      )}
    </div>
  );
}

export function DecideProof({ groupId, proofId }: { groupId: string; proofId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(decideProofAction, null);
  const [rejecting, setRejecting] = useState(false);
  if (state?.ok) return <Message state={state} />;
  return (
    <div className="grid gap-2">
      {!rejecting ? (
        <div className="flex flex-wrap gap-2">
          <form action={action}>
            <input type="hidden" name="groupId" value={groupId} />
            <input type="hidden" name="proofId" value={proofId} />
            <input type="hidden" name="decision" value="accept" />
            <Button type="submit" disabled={pending} className={small}>
              {pending ? t("common.saving") : t("dp.accept")}
            </Button>
          </form>
          <Button type="button" variant="plain" className={small} onClick={() => setRejecting(true)}>
            {t("dp.reject")}
          </Button>
        </div>
      ) : (
        <form action={action} className="grid gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="proofId" value={proofId} />
          <input type="hidden" name="decision" value="reject" />
          <label className="block font-semibold">
            {t("dp.why")}
            <textarea name="reason" required minLength={5} maxLength={300} rows={2} className={input} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={pending} className={small}>
              {pending ? t("common.saving") : t("dp.rejectBtn")}
            </Button>
            <Button type="button" variant="plain" className={small} onClick={() => setRejecting(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}

export function CorrectEntry({
  groupId,
  entryId,
  description,
  membershipId,
  members,
  canChangePayer,
}: {
  groupId: string;
  entryId: string;
  description: string;
  membershipId: string | null;
  members: { membershipId: string; name: string }[];
  canChangePayer: boolean;
}) {
  const t = useT();
  const [state, action, pending] = useActionState(correctEntryAction, null);
  return (
    <form action={action} className="grid gap-3 border-t border-line pt-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="entryId" value={entryId} />
      {canChangePayer ? (
        <label className="block font-semibold">
          {t("ce.who")}
          <select name="membershipId" defaultValue={membershipId ?? ""} className={input}>
            <option value="">{t("common.notKnown")}</option>
            {members.map((m) => (
              <option key={m.membershipId} value={m.membershipId}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="membershipId" value={membershipId ?? ""} />
      )}
      <Field label={t("ce.desc")} name="description" id={`desc-${entryId}`} required minLength={2} maxLength={140} defaultValue={description} />
      <p className="text-sm text-mute">{t("ce.note")}</p>
      <Message state={state} />
      <Button type="submit" variant="plain" disabled={pending} className={small}>
        {pending ? t("common.saving") : t("ce.button")}
      </Button>
    </form>
  );
}
