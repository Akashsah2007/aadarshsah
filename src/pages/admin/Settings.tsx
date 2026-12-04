import { Download } from "lucide-react";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { MailConfigForm, PasswordForm, TestEmailForm } from "@/components/admin/SettingsForms";
import { removeSamplesWithUndo, revokeOtherSessions } from "@/admin/actions";
import { confirmDialog, toast } from "@/admin/feedback";
import { formatBytes, formatDateTime } from "@/lib/format";
import { api } from "@/lib/api";
import type { SettingsPayload } from "@/lib/payloads";
import { RefreshContext, useApi } from "@/lib/useApi";
import { AdminError, AdminLoading, useAdminTitle } from "./AdminLayout";

export default function SettingsAdmin() {
  useAdminTitle("Settings");
  const { data, error, reload } = useApi<SettingsPayload>("/api/admin/settings");
  if (error) return <AdminError message={error.message} />;
  if (!data) return <AdminLoading />;
  const { provider } = data;

  return (
    <RefreshContext.Provider value={reload}>
      <header className="a-head">
        <div>
          <p className="a-eyebrow">Settings</p>
          <h1>Studio settings</h1>
        </div>
      </header>

      <div className="a-grid-2">
        <section id="email" className="a-card">
          <h2 className="a-card-title">Enquiry emails</h2>
          <p className="a-hint">Every enquiry is saved in the inbox here. Connect an email account to also get each one in your Gmail.</p>
          <dl className="a-dl">
            <div>
              <dt>Status</dt>
              <dd>
                {provider ? (
                  <span className="a-badge a-badge--ok">Connected · {provider === "resend" ? "Resend" : `SMTP ${data.smtpHost}`}</span>
                ) : (
                  <span className="a-badge a-badge--warn">Not connected</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Sent to</dt>
              <dd>{data.recipient || "— add your email below or in Site content → Contact"}</dd>
            </div>
          </dl>
          {provider && <TestEmailForm />}
          {data.mailSource === "env" ? (
            <p className="a-hint a-hint--box">These settings come from the server's environment variables, so they're managed there.</p>
          ) : (
            <MailConfigForm initial={data.mailForm} connected={!!provider} />
          )}
        </section>

        <div className="a-stack">
          <section id="password" className="a-card">
            <h2 className="a-card-title">Admin password</h2>
            <p className="a-hint">Changing it here replaces the password from your environment file and signs out other devices.</p>
            <PasswordForm />
            <Devices />
            <div className="a-form-foot a-signout-others">
              <button
                type="button"
                className="a-btn a-btn--ghost a-btn--sm"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: "Sign out every other device?",
                    message: "Phones, laptops or browsers where you're signed in will need the password again. This device stays signed in.",
                    confirmLabel: "Sign them out",
                  });
                  if (!ok) return;
                  try {
                    await revokeOtherSessions();
                    toast("Signed out everywhere else.");
                  } catch {
                    toast("Couldn't sign out other devices.", "error");
                  }
                }}
              >
                Sign out other devices
              </button>
              <span className="a-muted">Use this if you signed in on someone else's computer.</span>
            </div>
          </section>

          <section id="backup" className="a-card">
            <h2 className="a-card-title">Backup &amp; storage</h2>
            <dl className="a-dl">
              <div>
                <dt>Uploaded files</dt>
                <dd>
                  {data.files} file{data.files === 1 ? "" : "s"} · {formatBytes(data.bytes) || "0 B"}
                </dd>
              </div>
              <div>
                <dt>Daily snapshots</dt>
                <dd>
                  {data.snapshots.count
                    ? `${data.snapshots.count} kept · latest ${data.snapshots.latest} (database only, on this server)`
                    : "The first one is made a few seconds after the site starts"}
                </dd>
              </div>
              <div>
                <dt>Max upload size</dt>
                <dd>{formatBytes(data.maxUploadBytes)}</dd>
              </div>
              <div>
                <dt>Data folder</dt>
                <dd>
                  <code>{data.dataDir}</code>
                </dd>
              </div>
            </dl>
            <p className="a-hint">
              One download with everything — projects, text, enquiries and every uploaded file. Safe to run while the site is live. Keep a
              copy somewhere other than this server; the file includes instructions for restoring it.
            </p>
            <a href="/api/admin/backup" className="a-btn a-btn--primary" download onClick={() => toast("Preparing your backup — the download will start in a moment.", "info")}>
              <Download /> Download backup
            </a>
          </section>

          <section className="a-card">
            <h2 className="a-card-title">Sample content</h2>
            {data.samples ? (
              <>
                <p className="a-hint">{data.samples} placeholder projects are still on the site.</p>
                <form action={() => removeSamplesWithUndo(reload)}>
                  <ConfirmButton
                    className="a-btn a-btn--danger"
                    message={`Remove all ${data.samples} sample projects?`}
                    detail="Your own projects are not affected."
                    confirmLabel="Remove samples"
                  >
                    Remove sample projects
                  </ConfirmButton>
                </form>
              </>
            ) : (
              <p className="a-hint">All sample projects have been removed.</p>
            )}
          </section>
        </div>
      </div>
    </RefreshContext.Provider>
  );
}

/* Where you're signed in, with a per-device sign-out. */
function Devices() {
  const { data, reload } = useApi<{ items: { id: string; createdAt: number; ip: string; userAgent: string; current: boolean }[] }>("/api/admin/sessions");
  if (!data || data.items.length === 0) return null;
  const device = (ua: string) =>
    `${/iPhone|iPad/.test(ua) ? "iPhone / iPad" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Device"} · ${
      /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "browser"
    }`;
  return (
    <div className="a-devices">
      <h3 className="a-subhead">Signed in on</h3>
      <ul>
        {data.items.map((s) => (
          <li key={s.id}>
            <span>
              <strong>{device(s.userAgent)}</strong>
              <small>
                {s.current ? "This device · " : ""}since {formatDateTime(new Date(s.createdAt).toISOString())}
                {s.ip ? ` · ${s.ip}` : ""}
              </small>
            </span>
            {!s.current && (
              <button
                type="button"
                className="a-btn a-btn--sm a-btn--ghost"
                onClick={async () => {
                  try {
                    await api(`/api/admin/sessions/${s.id}`, { method: "DELETE" });
                    toast("That device is signed out.");
                  } catch {
                    toast("Couldn't sign that device out.", "error");
                  }
                  reload();
                }}
              >
                Sign out
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}