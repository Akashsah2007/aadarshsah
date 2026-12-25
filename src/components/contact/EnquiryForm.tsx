import { cloneElement, useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { api, ApiError, formObject } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { disciplineName } from "@/lib/categories";
import { fill } from "@/lib/format";
import { useSite } from "@/site/SiteData";
import { SERVICE_OPTIONS, type EnquiryField, type EnquiryState } from "@/lib/enquiry-schema";
import { ed, pick } from "@/lib/edit";
import { T } from "@/components/site/T";

const initial: EnquiryState = { status: "idle" };

/* Sends the form to the Express API; validation errors come back as state. */
async function submitEnquiry(_prev: EnquiryState, fd: FormData): Promise<EnquiryState> {
  try {
    return await api<EnquiryState>("/api/enquiries", { body: formObject(fd) });
  } catch (err) {
    if (err instanceof ApiError && err.data.status === "error") return err.data as unknown as EnquiryState;
    const values = formObject(fd) as Partial<Record<EnquiryField, string>>;
    return { status: "error", message: "Couldn't send — check your connection and try again.", errors: {}, values };
  }
}

type Errors = Partial<Record<EnquiryField, string>>;

/* The same checks the server makes, so mistakes show instantly and in place. */
function validate(fd: FormData): Errors {
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const errors: Errors = {};
  if (!get("name")) errors.name = "Please tell me your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(get("email"))) errors.email = "Enter an email address I can reply to.";
  if (!get("service")) errors.service = "Choose the service you need.";
  const description = get("description");
  if (description.length < 20) errors.description = description ? "A little more detail, please (20 characters or more)." : "Tell me about the project.";
  const reference = get("reference");
  if (reference && !/^https?:\/\/\S+\.\S+/i.test(reference)) errors.reference = "Use a full link starting with https://";
  return errors;
}

const FIELD_ORDER: EnquiryField[] = ["name", "email", "phone", "company", "service", "description", "budget", "deadline", "reference"];

function focusFirstError(form: HTMLFormElement | null, errors: Errors) {
  const first = FIELD_ORDER.find((f) => errors[f]);
  if (!form || !first) return;
  if (first === "budget" || first === "deadline" || first === "reference") form.querySelector("details")?.setAttribute("open", "");
  const el = form.querySelector<HTMLElement>(`[name="${first}"]`);
  el?.focus({ preventScroll: true });
  el?.closest(".field, fieldset")?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export function EnquiryForm({ defaultService = "", successText }: { defaultService?: string; successText: string }) {
  const { copy, services } = useSite().content;
  const serviceName = (value: string) =>
    value === "multiple" ? copy.formServiceMany : value === "not-sure" ? copy.formServiceUnsure : disciplineName(services, value);
  // A signed timestamp from the server; enquiries sent within seconds of it are treated as bots.
  const { data: tokenData } = useApi<{ token: string }>("/api/form-token");
  const token = tokenData?.token ?? "";
  const [state, action, pending] = useActionState(submitEnquiry, initial);
  const [resetKey, setResetKey] = useState(0);
  const [clientErrors, setClientErrors] = useState<Errors>({});
  // Each submission returns a new state object, so a dismissed success stays dismissed.
  const [dismissed, setDismissed] = useState<EnquiryState | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  // Keeps the card from collapsing (and the page from jumping) when the confirmation replaces the form.
  const [formHeight, setFormHeight] = useState(0);

  // After sending: move focus (and the view) to the confirmation. After a server-side error: to the first problem.
  useEffect(() => {
    if (state.status === "success") {
      doneRef.current?.focus({ preventScroll: true });
      doneRef.current?.closest(".enquiry")?.scrollIntoView({ block: "center", behavior: "smooth" });
    } else if (state.status === "error") focusFirstError(formRef.current, state.errors);
  }, [state]);

  if (state.status === "success" && state !== dismissed) {
    return (
      <div className="enquiry enquiry--done" role="status" aria-live="polite" style={{ minHeight: Math.min(formHeight, 560) || undefined }}>
        <div className="enquiry-done">
          <span className="enquiry-done-icon">
            <Check />
          </span>
          <p className="meta">{copy.formDoneLabel}
            {state.ref ? ` · ${state.ref}` : ""}</p>
          <h3 className="h-project" ref={doneRef} tabIndex={-1}>
            {fill(copy.formDoneTitle, { name: state.name })}
          </h3>
          <p className="body-muted">{successText}</p>
          <button
            type="button"
            className="link-arrow"
            onClick={() => {
              setDismissed(state);
              setClientErrors({});
              setResetKey((k) => k + 1);
            }}
          >
            {copy.formAgain} <ArrowRight />
          </button>
        </div>
      </div>
    );
  }

  const showError = state.status === "error" && state !== dismissed;
  const err: Errors = { ...(showError ? state.errors : {}), ...clientErrors };
  const val = showError ? state.values : {};
  const v = (f: EnquiryField, fallback = "") => val[f] ?? fallback;
  const hasExtra = !!(err.budget || err.deadline || err.reference || v("budget") || v("deadline") || v("reference"));

  return (
    <form
      ref={formRef}
      action={action}
      className="enquiry"
      noValidate
      key={resetKey}
      onSubmit={(e) => {
        const errors = validate(new FormData(e.currentTarget));
        setClientErrors(errors);
        if (Object.keys(errors).length) {
          e.preventDefault();
          focusFirstError(e.currentTarget, errors);
          return;
        }
        setFormHeight(e.currentTarget.offsetHeight);
      }}
      onInput={(e) => {
        // Clear a field's message as soon as it's being fixed.
        const name = (e.target as HTMLInputElement).name as EnquiryField;
        if (clientErrors[name]) setClientErrors(({ [name]: _gone, ...rest }) => rest);
      }}
    >
      <div className="enquiry-head">
        <p className="enquiry-req">
          <span aria-hidden="true">*</span> <T k="copy.formRequired">{copy.formRequired}</T>
        </p>
      </div>

      {(showError || Object.keys(clientErrors).length > 0) && (
        <p className="form-alert" role="alert">
          {showError ? state.message : "A couple of details need a look — they're marked below."}
        </p>
      )}

      <input type="hidden" name="_t" value={token} />
      {/* Honeypot — hidden from people, irresistible to bots. */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="form-grid">
        <Field id="name" label={<T k="copy.formName">{copy.formName}</T>} required error={err.name}>
          <input id="name" name="name" autoComplete="name" required maxLength={100} defaultValue={v("name")} />
        </Field>
        <Field id="email" label={<T k="copy.formEmail">{copy.formEmail}</T>} required error={err.email}>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={200} defaultValue={v("email")} />
        </Field>
        <Field id="phone" label={<T k="copy.formPhone">{copy.formPhone}</T>} half error={err.phone}>
          <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={40} defaultValue={v("phone")} />
        </Field>
        <Field id="company" label={<T k="copy.formCompany">{copy.formCompany}</T>} half error={err.company}>
          <input id="company" name="company" autoComplete="organization" maxLength={120} defaultValue={v("company")} />
        </Field>

        <fieldset className="field field--full service-pick" aria-describedby={err.service ? "service-error" : undefined}>
          <legend>
            <T k="copy.formService">{copy.formService}</T> <span aria-hidden="true">*</span>
          </legend>
          <div className="chips">
            {SERVICE_OPTIONS.map((o) => (
              <label key={o.value} className="chip-radio">
                <input
                  type="radio"
                  name="service"
                  value={o.value}
                  required
                  defaultChecked={v("service", defaultService) === o.value}
                />
                <span {...ed(o.value === "multiple" ? "copy.formServiceMany" : o.value === "not-sure" ? "copy.formServiceUnsure" : `services.disciplines.${o.value}.title`)}>{serviceName(o.value)}</span>
              </label>
            ))}
          </div>
          {err.service && (
            <p className="field-error" id="service-error">
              {err.service}
            </p>
          )}
        </fieldset>

        <Field id="description" label={<T k="copy.formDescription">{copy.formDescription}</T>} required full error={err.description}>
          <textarea
            id="description"
            name="description"
            rows={4}
            required
            minLength={20}
            maxLength={5000}
            placeholder={copy.formDescriptionHint}
            defaultValue={v("description")}
            {...pick("copy.formDescriptionHint")}
          />
        </Field>
      </div>

      {/* Optional details stay folded away so the form reads short. */}
      <details className="enquiry-more" {...(hasExtra ? { open: true } : {})}>
        <summary>
          <span {...ed("copy.formMore")}>{copy.formMore}</span>
          <small {...ed("copy.formOptional")}>{copy.formOptional}</small>
        </summary>
        <div className="form-grid form-grid--3">
          <Field id="budget" label={<T k="copy.formBudget">{copy.formBudget}</T>} half error={err.budget}>
            <input id="budget" name="budget" maxLength={80} placeholder={copy.formBudgetHint} defaultValue={v("budget")} {...pick("copy.formBudgetHint")} />
          </Field>
          <Field id="deadline" label={<T k="copy.formDeadline">{copy.formDeadline}</T>} half error={err.deadline}>
            <input id="deadline" name="deadline" type="date" defaultValue={v("deadline")} />
          </Field>
          <Field id="reference" label={<T k="copy.formReference">{copy.formReference}</T>} error={err.reference}>
            <input id="reference" name="reference" type="url" inputMode="url" maxLength={500} placeholder="https://" defaultValue={v("reference")} />
          </Field>
        </div>
      </details>

      <div className="enquiry-foot">
        <button type="submit" className="btn" disabled={pending || !token}>
          {pending ? (
            <>
              {copy.formSending} <LoaderCircle className="spin" />
            </>
          ) : (
            <>
              <T k="copy.formSend">{copy.formSend}</T> <ArrowRight />
            </>
          )}
        </button>
        <p className="enquiry-privacy" {...ed("copy.formPrivacy")}>{copy.formPrivacy}</p>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  required,
  optional,
  full,
  half,
  error,
  children,
}: {
  id: string;
  label: React.ReactNode;
  required?: boolean;
  optional?: boolean;
  full?: boolean;
  /** Sits beside another half field even on phones. */
  half?: boolean;
  error?: string;
  children: React.ReactElement;
}) {
  return (
    <div className={`field${full ? " field--full" : ""}${half ? " field--half" : ""}${error ? " has-error" : ""}`}>
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
        {optional && <span className="field-opt"> (optional)</span>}
      </label>
      {error
        ? cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            "aria-invalid": true,
            "aria-describedby": `${id}-error`,
          })
        : children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
