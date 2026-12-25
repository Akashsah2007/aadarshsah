import { ArrowRight, Circle, FolderOpen, ImagePlus, Inbox, PenLine } from "lucide-react";
import Link from "@/components/Link";
import { AddVideo } from "@/components/admin/AddVideo";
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
  useAdminTitle("Home");
  const { data, error, reload } = useApi<DashboardPayload>("/api/admin/dashboard");
  if (error) return <AdminError message={error.message} />;
  if (!data) return <AdminLoading />;

  const todo = data.checklist.filter((c) => !c.done);
  const drafts = data.total - data.published;

  return (
    <>
      <header className="a-head">
        <div>
          <h1>Welcome back, {data.name.split(" ")[0]}.</h1>
        </div>
      </header>

      {data.failedEmails > 0 && (
        <p className="a-alert a-alert--error">
          {data.failedEmails} enquiry email{data.failedEmails === 1 ? "" : "s"} couldn't be sent this week. They're safe in your <Link href="/admin/enquiries">inbox</Link>; the site retries automatically — check the email settings in <Link href="/admin/settings#email">Settings</Link>.
        </p>
      )}

      <MissingFiles />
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

      <AddVideo onAdded={reload} />

      <nav className="a-tiles" aria-label="Shortcuts">
        <Link href="/admin/content">
          <PenLine /> <strong>Edit the site</strong>
          <small>Words, photos and colours</small>
        </Link>
        <Link href="/admin/projects/new">
          <ImagePlus /> <strong>Add a photo or design</strong>
          <small>Upload a file from this device</small>
        </Link>
        <Link href="/admin/projects">
          <FolderOpen /> <strong>My work</strong>
          <small>
            {data.published} on the site{drafts > 0 && `, ${drafts} hidden`}
          </small>
        </Link>
        <Link href="/admin/enquiries">
          <Inbox /> <strong>Messages</strong>
          <small>{data.counts.new ? `${data.counts.new} new` : "Nothing new"}</small>
        </Link>
      </nav>

      <div className="a-grid-2">
        <section className="a-card">
          <div className="a-card-head">
            <h2>Latest messages</h2>
            <Link href="/admin/enquiries" className="a-link">
              All messages <ArrowRight />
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
            <p className="a-empty">No messages yet. They appear here as soon as someone fills in your contact form.</p>
          )}
        </section>

        {todo.length > 0 && (
          <section className="a-card">
            <h2 className="a-card-title">Still to do</h2>
            <ul className="a-checklist">
              {todo.map((c) => (
                <li key={c.label}>
                  <Circle />
                  <Link href={c.href}>{c.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <StorageMeter />
    </>
  );
}
