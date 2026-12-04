import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft, Mail, MessageCircle, Trash2 } from "lucide-react";
import Link from "@/components/Link";
import { ConfirmButton, SubmitButton } from "@/components/admin/ConfirmButton";
import { deleteEnquiry, markEnquiryRead, undoEnquiryDelete, updateEnquiry, useAdminAction, useSubmit } from "@/admin/actions";
import { serviceLabel } from "@/lib/enquiry-schema";
import { formatDateTime, whatsappLink } from "@/lib/format";
import { ENQUIRY_STATUSES, enquiryRef, type Enquiry } from "@/lib/types";
import { RefreshContext, useApi, useRefresh } from "@/lib/useApi";
import { toast } from "@/admin/feedback";
import { AdminError, AdminLoading, useAdmin, useAdminTitle } from "./AdminLayout";

export default function EnquiryDetail() {
  useAdminTitle("Enquiry");
  const { id = "" } = useParams();
  // Opening a new enquiry marks it as read (server side), so refresh the sidebar count too.
  const { refreshMe } = useAdmin();
  const { data: e, error, reload } = useApi<Enquiry>(`/api/admin/enquiries/${encodeURIComponent(id)}`);
  // Opening a new enquiry marks it as read (an explicit update — loading it never changes anything).
  const unreadId = e?.status === "new" ? e.id : undefined;
  useEffect(() => {
    if (unreadId === undefined) return;
    markEnquiryRead(unreadId)
      .then(() => {
        reload();
        refreshMe();
      })
      .catch(() => {});
  }, [unreadId, reload, refreshMe]);

  if (error) return <AdminError message={error.status === 404 ? "This enquiry doesn't exist (it may have been deleted)." : error.message} />;
  if (!e) return <AdminLoading />;

  return (
    <RefreshContext.Provider
      value={() => {
        reload();
        refreshMe();
      }}
    >
      <EnquiryView e={e} />
    </RefreshContext.Provider>
  );
}

/* Private notes keep what you typed if saving fails, and count as unsaved until saved. */
function NotesForm({ id, notes }: { id: number; notes: string }) {
  const { onSubmit, pending, dirty, formProps } = useSubmit<{ ok?: boolean; message?: string }>(
    async (_prev, fd) => {
      try {
        await updateEnquiry(id, { notes: String(fd.get("notes") ?? "") });
        return { ok: true };
      } catch {
        return { message: "Couldn't save the notes — try again." };
      }
    },
    {},
    "Notes saved."
  );
  return (
    <form onSubmit={onSubmit} className="a-form" {...formProps}>
      <label className="a-field">
        <span className="sr-only">Notes</span>
        <textarea name="notes" rows={5} defaultValue={notes} placeholder="Quotes, call notes, next steps…" maxLength={5000} />
      </label>
      <button className="a-btn a-btn--sm" disabled={pending || !dirty}>
        {dirty ? "Save notes" : "Notes saved"}
      </button>
    </form>
  );
}

function EnquiryView({ e }: { e: Enquiry }) {
  const act = useAdminAction();
  const refresh = useRefresh();
  const navigate = useNavigate();
  const ref = enquiryRef(e.id);
  const subject = encodeURIComponent(`Re: your project enquiry (${ref})`);
  const body = encodeURIComponent(`Hi ${e.name.split(" ")[0]},\n\nThanks for getting in touch about your project.\n\n`);
  const wa = whatsappLink(e.phone);

  const rows: [string, React.ReactNode][] = [
    ["Email", <a key="e" href={`mailto:${e.email}`}>{e.email}</a>],
    ["Phone / WhatsApp", e.phone || "—"],
    ["Brand / company", e.company || "—"],
    ["Service", serviceLabel(e.service)],
    ["Budget", e.budget || "—"],
    ["Deadline", e.deadline || "—"],
    [
      "Reference",
      e.reference ? (
        <a key="r" href={e.reference} target="_blank" rel="noopener noreferrer nofollow">
          {e.reference}
        </a>
      ) : (
        "—"
      ),
    ],
    ["Received", formatDateTime(e.createdAt)],
    ["Email notification", e.emailStatus],
  ];

  return (
    <>
      <header className="a-head">
        <div>
          <Link href="/admin/enquiries" className="a-back">
            <ArrowLeft /> Enquiries
          </Link>
          <h1>{e.name}</h1>
          <p className="a-muted">
            {ref} · {serviceLabel(e.service)}
          </p>
        </div>
        <div className="a-head-actions">
          <a
            href={`mailto:${e.email}?subject=${subject}&body=${body}`}
            className="a-btn a-btn--primary"
            onClick={() => {
              // Opening your mail app to reply counts as replying.
              if (e.status === "new" || e.status === "read") {
                updateEnquiry(e.id, { status: "replied" })
                  .then(() => {
                    toast("Marked as replied.");
                    refresh();
                  })
                  .catch(() => {});
              }
            }}
          >
            <Mail /> Reply by email
          </a>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="a-btn a-btn--ghost">
              <MessageCircle /> WhatsApp
            </a>
          )}
        </div>
      </header>

      <div className="a-grid-2 a-grid-2--wide">
        <section className="a-card">
          <h2 className="a-card-title">Project description</h2>
          <p className="a-prewrap">{e.description}</p>
          <dl className="a-dl">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="a-stack">
          <section className="a-card">
            <h2 className="a-card-title">Status</h2>
            <div className="a-status-row">
              {ENQUIRY_STATUSES.map((s) => (
                <form key={s} action={act(() => updateEnquiry(e.id, { status: s }), `Marked as ${s}.`)}>
                  <SubmitButton className={`a-chip${e.status === s ? " is-on" : ""}`}>{s[0].toUpperCase() + s.slice(1)}</SubmitButton>
                </form>
              ))}
            </div>
          </section>
          <section className="a-card">
            <h2 className="a-card-title">Private notes</h2>
            <NotesForm id={e.id} notes={e.notes} />
          </section>
          <form
            action={async () => {
              try {
                await deleteEnquiry(e.id);
                toast("Enquiry deleted.", "ok", undoEnquiryDelete([e.id], () => navigate(`/admin/enquiries/${e.id}`)));
                navigate("/admin/enquiries");
              } catch {
                toast("Couldn't delete the enquiry.", "error");
              }
            }}
          >
            <ConfirmButton
              className="a-btn a-btn--danger a-btn--sm"
              message="Delete this enquiry?"
              detail="You can undo for a few seconds; after that it stays in the trash for 30 days. Archive it instead to keep it on record."
            >
              <Trash2 /> Delete enquiry
            </ConfirmButton>
          </form>
        </div>
      </div>
    </>
  );
}
