"use client";
import { useState } from "react";
import { reviewCopy, publish } from "./actions";
import { sections } from "./sections";
export function ManualAssessment({ id }: { id: string }) {
  const [copy, setCopy] = useState<{
    pdf: string;
    hash: string;
    date: string;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="grid gap-4" action={publish.bind(null, id)}>
      <fieldset disabled={busy} className="grid gap-4">
        <p>
          Prepare one page per section. Rank opportunities by value, effort and
          confidence. Separate price gaps from verified savings. State
          limitations and leave out internal notes.
        </p>
        {sections.map((name, i) => (
          <label key={name}>
            {i + 1}. {name}
            <textarea
              className="block w-full bg-slate-950 p-3"
              name={"page" + i}
              rows={5}
              required
              minLength={20}
              maxLength={i === 0 ? 700 : 1700}
              onChange={() => {
                setCopy(null);
                setMessage("");
              }}
            />
          </label>
        ))}
        <button
          type="button"
          className="rounded border p-3"
          onClick={async (e) => {
            const f = e.currentTarget.form!;
            if (!f.reportValidity()) return;
            const data = new FormData(f);
            setCopy(null);
            setBusy(true);
            setMessage("");
            try {
              const r = await reviewCopy(id, data);
              if (r) setCopy(r);
              else
                setMessage(
                  "Check the order and payment, complete every section and shorten long pages. Publication is on hold.",
                );
            } catch {
              setMessage(
                "Preview unavailable. Your text is still here. Try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Preparing…" : "Prepare private PDF for review"}
        </button>
      </fieldset>
      {message && <p role="alert">{message}</p>}
      {copy && (
        <>
          <a
            className="underline"
            download="assessment-review.pdf"
            href={"data:application/pdf;base64," + copy.pdf}
          >
            Download eight-page review copy
          </a>
          <input type="hidden" name="hash" value={copy.hash} />
          <input type="hidden" name="date" value={copy.date} />
          <label>
            <input type="checkbox" name="reviewed" required /> I reviewed all
            eight pages, the figures, payment and recipient.
          </label>
          <button className="rounded bg-teal-700 p-3">
            Publish reviewed PDF in this workspace
          </button>
        </>
      )}
    </form>
  );
}
