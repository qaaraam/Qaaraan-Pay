"use client";
import { startTransition, useActionState, useMemo, useState } from "react";
import { Alert, Button } from "@/components/ui";
import { useT } from "@/i18n/client";
import { parseMoney } from "@/lib/bank-csv";
import { checkDraft, draftToCsv, type Draft } from "@/lib/bank-text";
import { OldExcelError, excelToCsv, hasRows } from "@/lib/excel";
import type { FormState } from "./actions";
import { uploadStatementAction } from "./money-actions";
import { ReadError, readStatementFiles } from "./statement-reader";

const MAX_FILES = 10;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const pounds = (p: number) => `${p < 0 ? "−" : ""}£${(Math.abs(p) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;

/** One line on screen. The amount stays as typed until it is saved. */
type Row = { id: number; date: string; description: string; money: string; out: boolean; balance: number | null; unsure: boolean };
type Review = { name: string; rows: Row[]; opening: number | null; closing: number | null };

const penceOf = (row: Row) => {
  const pence = parseMoney(row.money);
  return pence === null || Number.isNaN(pence) || pence <= 0 ? null : row.out ? -pence : pence;
};

/** CSV and Excel files go straight in. A PDF or photo is read on this device, checked by the odayga, then saved. */
export function StatementUpload({ groupId }: { groupId: string }) {
  const t = useT();
  const [review, setReview] = useState<Review | null>(null);
  const [reading, setReading] = useState("");
  const [error, setError] = useState("");
  const [state, action, pending] = useActionState(async (previous: FormState, form: FormData) => {
    const result = await uploadStatementAction(previous, form);
    if (result?.ok) setReview(null);
    return result;
  }, null);

  const send = (file: File) => {
    const form = new FormData();
    form.set("groupId", groupId);
    form.set("file", file);
    startTransition(() => action(form));
  };

  const read = async (files: File[]) => {
    setError("");
    if (!files.length) return setError(t("msg.chooseCsv"));
    if (files.length > MAX_FILES) return setError(t("st.errMany", { n: MAX_FILES }));
    if (files.some((f) => f.size > MAX_FILE_BYTES)) return setError(t("st.errBig"));
    const isCsv = (f: File) => /\.csv$/i.test(f.name) || f.type === "text/csv";
    const isExcel = (f: File) => /\.xls[xmb]?$/i.test(f.name) || /ms-excel|spreadsheetml/.test(f.type);
    if (files.some((f) => isExcel(f) && !/\.csv$/i.test(f.name))) {
      if (files.length > 1) return setError(t("st.errMixed"));
      try {
        const csv = await excelToCsv(new Uint8Array(await files[0]!.arrayBuffer()));
        return hasRows(csv) ? send(new File([csv], files[0]!.name, { type: "text/csv" })) : setError(t("st.errNone"));
      } catch (e) {
        return setError(t(e instanceof OldExcelError ? "st.errOldExcel" : "st.errRead"));
      }
    }
    if (files.some(isCsv)) return files.length === 1 ? send(files[0]!) : setError(t("st.errMixed"));
    // Each PDF is its own statement, so its dates stay separate. Photos together are the pages of one statement.
    if (files.length > 1 && files.some((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name))) return setError(t("st.errOnePdf"));
    setReading(t("st.reading"));
    try {
      const draft = await readStatementFiles(files, today(), (page, pages) => setReading(t("st.readingPage", { page, pages })));
      if (!draft.lines.length) return setError(t("st.errNone"));
      setReview({
        name: files[0]!.name,
        opening: draft.opening,
        closing: draft.closing,
        rows: draft.lines.map((l, id) => ({
          id,
          date: l.date,
          description: l.description,
          money: (Math.abs(l.amount) / 100).toFixed(2),
          out: l.amount < 0,
          balance: l.balance,
          unsure: l.unsure,
        })),
      });
    } catch (e) {
      const reason = e instanceof ReadError ? e.reason : "unreadable";
      setError(t(reason === "password" ? "st.errPassword" : reason === "pages" ? "st.errPages" : "st.errRead"));
    } finally {
      setReading("");
    }
  };

  if (review) {
    return (
      <ReviewLines
        review={review}
        state={state}
        pending={pending}
        onChange={(rows) => setReview({ ...review, rows })}
        onCancel={() => setReview(null)}
        onSave={(draft) => send(new File([draftToCsv(draft)], review.name, { type: "text/csv" }))}
      />
    );
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const files = new FormData(event.currentTarget).getAll("file");
        void read(files.filter((f): f is File => f instanceof File && f.size > 0));
      }}
    >
      <label className="block font-semibold">
        {t("st.file")}
        <input
          name="file"
          type="file"
          multiple
          accept=".csv,text/csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/pdf,.pdf,image/*"
          required
          className="mt-1.5 block w-full min-w-0 rounded-2xl border-2 border-dashed border-mute/40 bg-soft p-3 text-sm font-normal file:mr-3 file:rounded-full file:border-0 file:bg-deep file:px-4 file:py-2 file:font-bold file:text-white"
        />
        <span className="mt-1 block text-sm font-normal text-mute">{t("st.hint")}</span>
      </label>
      <p className="rounded-2xl bg-soft p-3 text-sm text-mute">{t("st.columns")}</p>
      {error && <Alert>{error}</Alert>}
      {!error && !reading && state?.message && <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>}
      <Button type="submit" disabled={pending || !!reading}>
        {reading || (pending ? t("st.reading") : t("st.button"))}
      </Button>
    </form>
  );
}

function ReviewLines({
  review,
  state,
  pending,
  onChange,
  onCancel,
  onSave,
}: {
  review: Review;
  state: FormState;
  pending: boolean;
  onChange: (rows: Row[]) => void;
  onCancel: () => void;
  onSave: (draft: Draft) => void;
}) {
  const t = useT();
  const { rows, opening, closing } = review;
  const draft = useMemo<Draft>(
    () => ({ opening, closing, lines: rows.map((r) => ({ date: r.date, description: r.description, amount: penceOf(r) ?? 0, balance: r.balance, unsure: r.unsure })) }),
    [rows, opening, closing],
  );
  const check = checkDraft(draft);
  // Lines that disagree with the bank are easy to save by accident, so that needs its own tick.
  const [anyway, setAnyway] = useState(false);
  const stop = check.compared && !check.agrees;
  const broken = rows.some((r) => !r.date || r.date > today() || penceOf(r) === null);
  const total = (out: boolean) => draft.lines.reduce((s, l) => s + (l.amount < 0 === out ? Math.abs(l.amount) : 0), 0);
  const end = closing ?? draft.lines.findLast((l) => l.balance !== null)?.balance ?? null;
  const change = (id: number, now: Partial<Row>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...now } : r)));
  const box = "min-h-11 min-w-0 rounded-xl border border-mute/40 bg-white px-3 text-base";

  return (
    <div className="grid gap-3">
      <h3 className="font-bold">{t("st.checkTitle", { n: rows.length })}</h3>
      <p className="text-sm text-mute">{t("st.checkText")}</p>
      <dl className="grid grid-cols-3 divide-x divide-line rounded-2xl bg-soft py-2 text-center text-sm">
        {[
          [t("money.in"), pounds(total(false))],
          [t("money.out"), pounds(total(true))],
          [t("money.balance"), end === null ? "–" : pounds(end)],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 px-1">
            <dt className="text-xs text-mute">{label}</dt>
            <dd className="font-bold break-words text-deep">{value}</dd>
          </div>
        ))}
      </dl>
      <Alert tone={check.agrees ? "good" : "bad"}>{t(check.agrees ? "st.agrees" : check.compared ? "st.wrong" : "st.noBalance")}</Alert>
      <ul className="grid gap-2">
        {rows.map((r, i) => {
          const look = check.wrong[i] || r.unsure || penceOf(r) === null;
          return (
            <li key={r.id} className={`grid gap-2 rounded-2xl border p-3 ${look ? "border-bad bg-bad-soft" : "border-line bg-white"}`}>
              {look && <p className="text-sm font-semibold text-bad">{t("st.look")}</p>}
              <input aria-label={t("ce.desc")} value={r.description} maxLength={140} onChange={(e) => change(r.id, { description: e.target.value })} className={`${box} w-full`} />
              <div className="grid grid-cols-2 gap-2">
                <input aria-label={t("st.date")} type="date" value={r.date} max={today()} onChange={(e) => change(r.id, { date: e.target.value })} className={box} />
                <input aria-label={t("pf.amount")} inputMode="decimal" value={r.money} onChange={(e) => change(r.id, { money: e.target.value })} className={`${box} text-right font-bold`} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  {[false, true].map((out) => (
                    <button
                      key={String(out)}
                      type="button"
                      aria-pressed={r.out === out}
                      onClick={() => change(r.id, { out, unsure: false })}
                      className={`min-h-11 rounded-full border px-4 text-sm font-bold ${r.out === out ? (out ? "border-bad bg-bad text-white" : "border-good bg-good text-white") : "border-line bg-white text-mute"}`}
                    >
                      {t(out ? "money.out" : "money.in")}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => onChange(rows.filter((x) => x.id !== r.id))} className="min-h-11 px-2 text-sm font-semibold text-bad underline">
                  {t("st.remove")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {state && !state.ok && state.message && <Alert>{state.message}</Alert>}
      {stop && (
        <label className="flex items-start gap-3 rounded-2xl border border-bad bg-bad-soft p-3 text-sm font-semibold">
          <input type="checkbox" checked={anyway} onChange={(e) => setAnyway(e.target.checked)} className="mt-0.5 size-5 shrink-0" />
          {t("st.anyway")}
        </label>
      )}
      <Button type="button" disabled={pending || broken || !rows.length || (stop && !anyway)} onClick={() => onSave(draft)}>
        {pending ? t("common.saving") : t("st.save", { n: rows.length })}
      </Button>
      <Button type="button" variant="plain" disabled={pending} onClick={onCancel}>
        {t("common.cancel")}
      </Button>
    </div>
  );
}
