import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, LoaderCircle, Plus, X } from "lucide-react";
import { saveContentAction, useSubmit, type ContentState } from "@/admin/actions";
import { saveStatus } from "@/admin/feedback";

/* A section of the content editor: its own form, with a save bar that stays in reach. */
export function SectionForm({ section, children }: { section: string; children: React.ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const { state, onSubmit, pending, dirty, formProps } = useSubmit<ContentState & { errors?: Record<string, string> }>(
    async (prev, fd) => {
      const result = await saveContentAction(prev, fd);
      markFieldErrors(form.current, (result as { errors?: Record<string, string> }).errors);
      return result;
    },
    {},
    "Saved — live on the site now."
  );
  return (
    <form ref={form} onSubmit={onSubmit} className="a-form" {...formProps}>
      <input type="hidden" name="section" value={section} />
      {children}
      {!state.ok && state.message && (
        <p className="a-field-error" role="alert">
          {state.message}
        </p>
      )}
      <div className={`a-savebar${dirty ? " is-dirty" : ""}`}>
        <span className="a-savebar-status" aria-live="polite">
          {saveStatus(dirty, pending)}
        </span>
        <button className="a-btn a-btn--primary" disabled={pending || !dirty}>
          {pending ? <LoaderCircle className="spin" /> : <Check />} Save changes
        </button>
      </div>
    </form>
  );
}

/*
 * Marks fields the server rejected: the input gets aria-invalid and its label a
 * data-error message (shown by CSS), so the problem is visible right where it is.
 */
function markFieldErrors(form: HTMLFormElement | null, errors: Record<string, string> | undefined) {
  if (!form) return;
  form.querySelectorAll("[data-error]").forEach((el) => el.removeAttribute("data-error"));
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute("aria-invalid"));
  for (const [name, message] of Object.entries(errors ?? {})) {
    const input = form.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`);
    if (!input) continue;
    input.setAttribute("aria-invalid", "true");
    input.closest(".a-field")?.setAttribute("data-error", message);
  }
}

interface RowField {
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  /** Text area height. */
  rows?: number;
  /** The most the server keeps; typing stops there instead of the text being cut on save. */
  max?: number;
}

/* Repeating rows (tools, responsibilities…) serialised into one hidden JSON field. */
export function RowsEditor({
  name,
  fields,
  initial,
  addLabel,
  max = 12,
  stacked = false,
}: {
  name: string;
  fields: RowField[];
  initial: Record<string, string>[];
  addLabel: string;
  max?: number;
  /** One field under another, for long text. */
  stacked?: boolean;
}) {
  const [rows, setRows] = useState<Record<string, string>[]>(() => initial.map((r, i) => ({ ...r, _id: String(i) })));
  const [nextId, setNextId] = useState(initial.length);
  const set = (id: string, key: string, value: string) => setRows((rs) => rs.map((r) => (r._id === id ? { ...r, [key]: value } : r)));
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const copy = [...rs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const payload = rows.map((r) => Object.fromEntries(fields.map((f) => [f.key, r[f.key] ?? ""])));

  return (
    <div className={`a-rows${stacked ? " a-rows--stacked" : ""}`}>
      <input type="hidden" name={name} value={JSON.stringify(payload)} />
      {rows.map((r, i) => (
        <div key={r._id} className="a-rows-item">
          <span className="a-rows-n">{String(i + 1).padStart(2, "0")}</span>
          <div className="a-rows-fields">
            {fields.map((f) => (
              <label key={f.key} className="a-field">
                <span>{f.label}</span>
                {f.multiline ? (
                  <textarea rows={f.rows ?? 2} maxLength={f.max} value={r[f.key] ?? ""} placeholder={f.placeholder} onChange={(e) => set(r._id, f.key, e.target.value)} />
                ) : (
                  <input maxLength={f.max} value={r[f.key] ?? ""} placeholder={f.placeholder} onChange={(e) => set(r._id, f.key, e.target.value)} />
                )}
              </label>
            ))}
          </div>
          <div className="a-rows-actions">
            <button type="button" className="a-icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
              <ArrowUp />
            </button>
            <button type="button" className="a-icon-btn" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down">
              <ArrowDown />
            </button>
            <button type="button" className="a-icon-btn a-icon-btn--danger" onClick={() => setRows((rs) => rs.filter((x) => x._id !== r._id))} aria-label="Remove">
              <X />
            </button>
          </div>
        </div>
      ))}
      {rows.length < max && (
        <button
          type="button"
          className="a-btn a-btn--ghost a-btn--sm"
          onClick={() => {
            setRows((rs) => [...rs, { _id: `n${nextId}` }]);
            setNextId((n) => n + 1);
          }}
        >
          <Plus /> {addLabel}
        </button>
      )}
    </div>
  );
}
