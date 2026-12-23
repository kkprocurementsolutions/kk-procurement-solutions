"use client";
import { useState } from "react";
import { record } from "./actions";
const field =
  "mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-sm text-slate-100";
export default function Editor({
  id,
  index,
  revision,
  subject,
  body,
  note,
  locked,
}: {
  id: string;
  index: number;
  revision: number;
  subject: string;
  body: string;
  note: string;
  locked: boolean;
}) {
  const [text, setText] = useState(body),
    [title, setTitle] = useState(subject),
    [notes, setNotes] = useState(note);
  const dirty = text !== body || title !== subject;
  return (
    <form action={record} className="space-y-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="index" value={index} />
      <fieldset disabled={locked} className="space-y-3">
        {index < 3 && (
          <label className="block">
            Subject
            <input
              className={field}
              required
              name="subject"
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        )}
        <label className="block">
          Draft wording
          <textarea
            className={field + " leading-6"}
            rows={index === 0 ? 13 : index === 3 ? 4 : 8}
            required
            maxLength={index === 3 ? 200 : 2200}
            name="body"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <p className="text-xs text-slate-300">
          {text.length}
          {index === 3 ? " / 200" : ""} characters ·{" "}
          {dirty
            ? "Save changes before approving. Editing resets approval."
            : notes !== note
              ? "Save notes before leaving this draft."
              : "Approval covers wording only."}
        </p>
        <label className="block">
          Internal review notes
          <textarea
            name="note"
            rows={2}
            maxLength={1200}
            className={field}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {!locked && (
          <div className="flex flex-wrap gap-2">
            <button
              className="rounded-lg border border-slate-500 px-4 py-2"
              name="action"
              value="save"
            >
              Save draft
            </button>
            <button
              className="rounded-lg border border-amber-400/40 px-4 py-2 text-amber-200"
              name="action"
              value="revise"
            >
              Needs edits
            </button>
            <button
              disabled={dirty}
              className="rounded-lg bg-teal-200 px-4 py-2 font-bold text-slate-950 disabled:opacity-40"
              name="action"
              value="approve"
            >
              Approve wording only
            </button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
