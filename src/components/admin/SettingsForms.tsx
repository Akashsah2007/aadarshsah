import { useActionState, useState } from "react";
import { Check, LoaderCircle, Send } from "lucide-react";
import {
  changePasswordAction,
  clearMailConfig,
  saveMailConfigAction,
  sendTestEmailAction,
  useSubmit,
  type SimpleState,
} from "@/admin/actions";
import { confirmDialog, toast } from "@/admin/feedback";
import type { FormResult, SettingsPayload } from "@/lib/payloads";
import { useRefresh } from "@/lib/useApi";

export function PasswordForm() {
  const [state, action, pending] = useActionState<SimpleState, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="a-form" key={state.ok ? "done" : "form"}>
      <label className="a-field">
        <span>Current password</span>
        <input name="current" type="password" autoComplete="current-password" required />
      </label>
      <label className="a-field">
        <span>New password (10+ characters)</span>
        <input name="next" type="password" autoComplete="new-password" minLength={10} required />
      </label>
      <label className="a-field">
        <span>Confirm new password</span>
        <input name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </label>
      <div className="a-form-foot">
        <button className="a-btn a-btn--primary" disabled={pending}>
          {pending && <LoaderCircle className="spin" />} Update password
        </button>
        {state.message && <span className={state.ok ? "a-field-ok" : "a-field-error"}>{state.message}</span>}
      </div>
    </form>
  );
}

export function TestEmailForm() {
  const [state, action, pending] = useActionState<SimpleState>(sendTestEmailAction, {});
  return (
    <form action={action} className="a-form-foot">
      <button className="a-btn" disabled={pending}>
        {pending ? <LoaderCircle className="spin" /> : <Send />} Send a test email
      </button>
      {state.message && (
        <span className={state.ok ? "a-field-ok" : "a-field-error"} role="status">
          {state.message}
        </span>
      )}
    </form>
  );
}

/* Email delivery settings, saved encrypted in the database (no server restart needed). */
export function MailConfigForm({ initial, connected }: { initial: SettingsPayload["mailForm"]; connected: boolean }) {
  const refresh = useRefresh();
  const [provider, setProvider] = useState(initial.provider);
  const { state, onSubmit, pending, dirty, formProps } = useSubmit<FormResult>(saveMailConfigAction, {}, "Email settings saved.");
  const err = state.errors ?? {};
  const field = (name: string) => `a-field a-field--grow${err[name] ? " has-error" : ""}`;

  return (
    <details className="a-details" open={!connected}>
      <summary>{connected ? "Change email settings" : "Connect your email"}</summary>
      <form onSubmit={onSubmit} className="a-form" {...formProps}>
        <div className="a-segmented" role="radiogroup" aria-label="Email service">
          {(
            [
              ["smtp", "Gmail / SMTP"],
              ["resend", "Resend"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className={provider === value ? "is-on" : undefined}>
              <input type="radio" name="provider" value={value} checked={provider === value} onChange={() => setProvider(value)} />
              {label}
            </label>
          ))}
        </div>

        {provider === "smtp" ? (
          <>
            <p className="a-hint">
              For Gmail: turn on 2-Step Verification, then create an <strong>App Password</strong> at{" "}
              <a className="a-link" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">
                myaccount.google.com/apppasswords
              </a>{" "}
              and paste it below. Your normal Gmail password won't work.
            </p>
            <div className="a-row">
              <label className={field("host")}>
                <span>Server</span>
                <input name="host" defaultValue={initial.host} placeholder="smtp.gmail.com" autoComplete="off" />
                {err.host && <em>{err.host}</em>}
              </label>
              <label className={`a-field${err.port ? " has-error" : ""}`} style={{ maxWidth: 110 }}>
                <span>Port</span>
                <input name="port" defaultValue={initial.port} inputMode="numeric" />
                {err.port && <em>{err.port}</em>}
              </label>
            </div>
            <label className={field("user")}>
              <span>Email address</span>
              <input name="user" type="email" defaultValue={initial.user} placeholder="you@gmail.com" autoComplete="off" />
              {err.user && <em>{err.user}</em>}
            </label>
            <label className={field("pass")}>
              <span>App password {initial.hasPassword && <small>— saved; leave empty to keep it</small>}</span>
              <input name="pass" type="password" autoComplete="new-password" placeholder={initial.hasPassword ? "••••••••••••••••" : "16 characters"} />
              {err.pass && <em>{err.pass}</em>}
            </label>
          </>
        ) : (
          <label className={field("resendKey")}>
            <span>Resend API key {initial.hasResendKey && <small>— saved; leave empty to keep it</small>}</span>
            <input name="resendKey" type="password" autoComplete="off" placeholder={initial.hasResendKey ? "••••••••••••" : "re_…"} />
            {err.resendKey && <em>{err.resendKey}</em>}
          </label>
        )}
        <label className={field("to")}>
          <span>
            Send enquiries to <small>— optional; defaults to the contact email on the site</small>
          </span>
          <input name="to" type="email" defaultValue={initial.to} placeholder="you@gmail.com" />
          {err.to && <em>{err.to}</em>}
        </label>
        <div className="a-form-foot">
          <button className="a-btn a-btn--primary" disabled={pending || !dirty}>
            {pending ? <LoaderCircle className="spin" /> : <Check />} Save email settings
          </button>
          {connected && (
            <button
              type="button"
              className="a-btn a-btn--ghost"
              data-clean
              onClick={async () => {
                const ok = await confirmDialog({ title: "Disconnect email?", message: "Enquiries will still be saved here.", confirmLabel: "Disconnect", danger: true });
                if (!ok) return;
                await clearMailConfig().catch(() => {});
                toast("Email disconnected.");
                refresh();
              }}
            >
              Disconnect
            </button>
          )}
        </div>
      </form>
    </details>
  );
}
