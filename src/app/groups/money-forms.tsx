"use client";
import { startTransition, useActionState, useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import type { FormState } from "./actions";
import { correctEntryAction, decideProofAction, submitProofAction, uploadStatementAction } from "./money-actions";

function Message({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>;
}

const small = "min-h-11 rounded-lg px-3 py-2 font-semibold";
const input = "mt-1.5 block w-full rounded-lg border border-mute/50 bg-white px-3 py-2 text-[16px] font-normal";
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
          setFileError("Add a photo or PDF of the payment.");
          return;
        }
        setPreparing(true);
        const file = await shrinkPhoto(picked);
        setPreparing(false);
        if (file.size > MAX_BYTES) {
          setFileError("The file is too big. The most is 4 MB. Try a screenshot instead.");
          return;
        }
        form.set("file", file);
        startTransition(() => action(form));
      }}
    >
      <input type="hidden" name="groupId" value={groupId} />
      <p className="rounded-lg bg-soft p-3">
        Pay into the group&apos;s bank account from your own bank app. Use the reference <strong className="font-mono">{reference}</strong> so the
        odayga knows it is you.
      </p>
      <Field label="Amount in pounds" name="amount" id="proof-amount" inputMode="decimal" required hint="For example 50 or 12.50" />
      <Field label="Date you paid" name="paidOn" id="proof-date" type="date" required defaultValue={today()} max={today()} />
      <Field label="Note (optional)" name="note" id="proof-note" maxLength={200} hint="For example: December payment" />
      <label className="block font-semibold">
        Photo or PDF of the payment
        <input name="file" type="file" accept="image/jpeg,image/png,image/heic,image/webp,application/pdf" required className={input} />
        <span className="mt-1 block text-sm font-normal text-mute">A screenshot from your bank app is best. Only you and the odayga can open it.</span>
      </label>
      {fileError && <Alert>{fileError}</Alert>}
      <Message state={state} />
      <Button type="submit" disabled={pending || preparing}>
        {preparing ? "Preparing the photo…" : pending ? "Sending…" : "Send proof"}
      </Button>
    </form>
  );
}

export function DecideProof({ groupId, proofId }: { groupId: string; proofId: string }) {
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
              {pending ? "Saving…" : "Accept"}
            </Button>
          </form>
          <Button type="button" variant="plain" className={small} onClick={() => setRejecting(true)}>
            Reject…
          </Button>
        </div>
      ) : (
        <form action={action} className="grid gap-2">
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="proofId" value={proofId} />
          <input type="hidden" name="decision" value="reject" />
          <label className="block font-semibold">
            Why are you rejecting it? The member will see this.
            <textarea name="reason" required minLength={5} maxLength={300} rows={2} className={input} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={pending} className={small}>
              {pending ? "Saving…" : "Reject"}
            </Button>
            <Button type="button" variant="plain" className={small} onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      <Message state={state} />
    </div>
  );
}

export function StatementUpload({ groupId }: { groupId: string }) {
  const [state, action, pending] = useActionState(uploadStatementAction, null);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      <label className="block font-semibold">
        Bank statement (CSV file)
        <input name="file" type="file" accept=".csv,text/csv" required className={input} />
        <span className="mt-1 block text-sm font-normal text-mute">
          In your bank&apos;s website or app, download the group account&apos;s transactions as CSV. Uploading the same lines twice is safe: they
          are only counted once.
        </span>
      </label>
      <Message state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Reading the statement…" : "Add the statement"}
      </Button>
    </form>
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
  const [state, action, pending] = useActionState(correctEntryAction, null);
  return (
    <form action={action} className="grid gap-3 border-t border-line pt-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="entryId" value={entryId} />
      {canChangePayer ? (
        <label className="block font-semibold">
          Who paid
          <select name="membershipId" defaultValue={membershipId ?? ""} className={input}>
            <option value="">Not known</option>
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
      <Field label="Description" name="description" id={`desc-${entryId}`} required minLength={2} maxLength={140} defaultValue={description} />
      <p className="text-sm text-mute">The date and amount come from the bank or a proof and cannot be changed. Everyone sees this correction.</p>
      <Message state={state} />
      <Button type="submit" variant="plain" disabled={pending} className={small}>
        {pending ? "Saving…" : "Save correction"}
      </Button>
    </form>
  );
}
