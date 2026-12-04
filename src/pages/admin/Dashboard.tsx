import { ArrowRight, Check, Circle, Plus } from "lucide-react";
import Link from "@/components/Link";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { removeSamplesWithUndo } from "@/admin/actions";
import { serviceLabel } from "@/lib/enquiry-schema";
import { formatDate } from "@/lib/format";
import type { DashboardPayload, MediaHealthPayload } from "@/lib/payloads";
import { enquiryRef } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { AdminError, AdminLoading, useAdminTitle } from "./AdminLayout";

/* Photos and videos on the site whose files don't load — each links to where it's replaced. Checked separately, so the dashboard isn't held up. */
function MissingFiles() {
  const { data } = useApi<MediaHealthPayload>("/api/admin/media-health");
  if (!data || data.missing.length === 0) return null;
  const n = data.missing.length;
  return (
    <section className="a-alert a-alert--error a-missing">
      <p>
        <strong>
          {n} photo{n === 1 ? "" : "s"} or video{n === 1 ? "" : "s"} can&apos;t be loaded
        </strong>{" "}
        — visitors see a placeholder instead. Upload each one again where it&apos;s used. For long videos, a YouTube or Vimeo link
        saves storage and plays better on phones.
      </p>
      <ul>
        {data.missing.map((m) => (
          <li key={m.id}>
            <Link href={m.href}>
              {m.label} <small>({m.kind})</small> <ArrowRight />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StorageMeter() {
  const { data } = useApi<{ used: number; cap: number }>("/api/admin/storage");
  if (!data) return null;
  const share = Math.min(1, data.used / data.cap);
  return (
    <section className={`a-storage${share > 0.9 ? " is-full" : ""}`}>
      <p>
        <strong>Storage</strong> {Math.round(data.used / 1e6)} MB of {Math.round(data.cap / 1e6)} MB used
        {share > 0.9 && " — nearly full: use YouTube/Vimeo links for long videos"}
      </p>
      <span className="a-progress" role="progressbar" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ transform: `scaleX(${share})` }} />
      </span>
    </section>
  );
}

export default function Dashboard() {
  useAdminTitle("Dashboard");
  const { data, error, reload } = useApi<DashboardPayload>("/api/admin/dashboard");
  if (error) return <AdminError message={error.message} />;
  if (!data) return <AdminLoading />;

  const remaining = data.checklist.filter((c) => !c.done).length;
  const drafts = data.total - data.published;

  return (
    <>
      <header className="a-head">
        <div>
          <p className="a-eyebrow">Dashboard</p>
          <h1>Welcome back, {data.name.split(" ")[0]}.</h1>
        </div>
        <Link href="/admin/projects/new" className="a-btn a-btn--primary">
          <Plus /> New project
        </Link>
      </header>

      {data.failedEmails > 0 && (
        <p className="a-alert a-alert--error">
          {data.failedEmails} enquiry email{data.failedEmails === 1 ? "" : "s"} couldn't be sent this week. They're safe in your <Link href="/admin/enquiries">inbox</Link>; the site retries automatically — check the email settings in <Link href="/admin/settings#email">Settings</Link>.
        </p>
      )}

      <MissingFiles />
      <StorageMeter />

      {data.samples > 0 && (
        <div className="a-banner">
          <div>
            <strong>{data.samples} sample projects are showing on your site.</strong>
            <p>They demonstrate the layouts with different aspect ratios. Replace them with your real work, or remove them all at once.</p>
          </div>
          <form action={() => removeSamplesWithUndo(reload)}>
            <ConfirmButton
              className="a-btn a-btn--ghost"
              message={`Remove all ${data.samples} sample projects?`}
              detail="Projects you've edited are kept. You can undo straight after."
              confirmLabel="Remove samples"
            >
              Remove samples
            </ConfirmButton>
          </form>
        </div>
      )}

      <section className="a-stats">
        <Link href="/admin/projects" className="a-stat">
          <span>Published projects</span>
          <strong>{data.published}</strong>
          <small>
            {drafts} draft{drafts === 1 ? "" : "s"}
          </small>
        </Link>
        <Link href="/admin/enquiries?status=new" className="a-stat a-stat--accent">
          <span>New enquiries</span>
          <strong>{data.counts.new}</strong>
          <small>{data.counts.all} total</small>
        </Link>
        <Link href="/admin/projects" className="a-stat">
          <span>Collaboration pieces</span>
          <strong>{data.collab}</strong>
          <small>shown in the Experience section</small>
        </Link>
      </section>

      <div className="a-grid-2">
        <section className="a-card">
          <div className="a-card-head">
            <h2>Recent enquiries</h2>
            <Link href="/admin/enquiries" className="a-link">
              All enquiries <ArrowRight />
            </Link>
          </div>
          {data.recent.length ? (
            <ul className="a-list">
              {data.recent.map((e) => (
                <li key={e.id}>
                  <Link href={`/admin/enquiries/${e.id}`}>
                    <span className={`a-dot a-dot--${e.status}`} aria-label={e.status} />
                    <span className="a-list-main">
                      <strong>{e.name}</strong>
                      <small>
                        {serviceLabel(e.service)} · {enquiryRef(e.id)}
                      </small>
                    </span>
                    <span className="a-list-meta">{formatDate(e.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="a-empty">No enquiries yet. They&apos;ll appear here the moment someone submits the form.</p>
          )}
        </section>

        <section className="a-card">
          <div className="a-card-head">
            <h2>Setup checklist</h2>
            <span className="a-muted">{remaining ? `${remaining} to go` : "All done"}</span>
          </div>
          <ul className="a-checklist">
            {data.checklist.map((c) => (
              <li key={c.label} className={c.done ? "is-done" : undefined}>
                {c.done ? <Check /> : <Circle />}
                {c.done ? <span>{c.label}</span> : <Link href={c.href}>{c.label}</Link>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
