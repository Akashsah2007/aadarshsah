import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Archive, CheckCheck, MailOpen, RotateCcw, Search, Trash2 } from "lucide-react";
import Link from "@/components/Link";
import { bulkEnquiries, purgeEnquiry, restoreEnquiries, undoEnquiryDelete } from "@/admin/actions";
import { confirmDialog, toast } from "@/admin/feedback";
import { serviceLabel } from "@/lib/enquiry-schema";
import { formatDateTime } from "@/lib/format";
import type { EnquiriesPayload } from "@/lib/payloads";
import { ENQUIRY_STATUSES, enquiryRef, type Enquiry, type EnquiryStatus } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { AdminError, AdminLoading, useAdmin, useAdminTitle } from "./AdminLayout";

const LABELS: Record<EnquiryStatus, string> = { new: "New", read: "Read", replied: "Replied", archived: "Archived" };

export default function EnquiriesAdmin() {
  useAdminTitle("Enquiries");
  const { refreshMe } = useAdmin();
  const [params] = useSearchParams();
  const status = params.get("status") as EnquiryStatus | null;
  const filter = status && ENQUIRY_STATUSES.includes(status) ? status : undefined;
  const trash = params.get("status") === "trash";
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  // Search as you type, without a request per keystroke.
  useEffect(() => {
    const t = window.setTimeout(() => setQ(query.trim()), 250);
    return () => window.clearTimeout(t);
  }, [query]);
  const qs = new URLSearchParams({ ...(trash ? { status: "trash" } : filter ? { status: filter } : {}), ...(q ? { q } : {}) }).toString();
  const { data, error, reload } = useApi<EnquiriesPayload>(`/api/admin/enquiries${qs ? `?${qs}` : ""}`);
  const [picked, setPicked] = useState<Set<number>>(new Set());

  const visible = new Set(data?.items.map((e) => e.id));
  const selected = [...picked].filter((id) => visible.has(id));
  const allPicked = !!data?.items.length && selected.length === data.items.length;

  const toggle = (id: number) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulk = async (change: { status: EnquiryStatus } | { delete: true }, done: string) => {
    if ("delete" in change) {
      const ok = await confirmDialog({
        title: `Delete ${selected.length} enquir${selected.length === 1 ? "y" : "ies"}?`,
        message: "You can undo for a few seconds; after that they stay in the trash for 30 days. Archiving keeps them on record instead.",
        confirmLabel: "Delete",
        danger: true,
      });
      if (!ok) return;
    }
    try {
      const ids = [...selected];
      const res = await bulkEnquiries(ids, change);
      const undo =
        "delete" in change
          ? undoEnquiryDelete(ids, () => {
              reload();
              refreshMe();
            })
          : undefined;
      toast(`${done} ${res.changed} enquir${res.changed === 1 ? "y" : "ies"}.`, "ok", undo);
      setPicked(new Set());
    } catch {
      toast("That didn't work — try again.", "error");
    }
    reload();
    refreshMe();
  };

  return (
    <>
      <header className="a-head">
        <div>
          <p className="a-eyebrow">Enquiries</p>
          <h1>Project enquiries</h1>
        </div>
      </header>

      <div className="a-toolbar">
        {data && (
          <nav className="a-tabs" aria-label="Filter by status">
            <Link href="/admin/enquiries" aria-current={!filter ? "page" : undefined}>
              Inbox <b>{data.counts.all - data.counts.archived}</b>
            </Link>
            {ENQUIRY_STATUSES.map((s) => (
              <Link key={s} href={`/admin/enquiries?status=${s}`} aria-current={filter === s ? "page" : undefined}>
                {LABELS[s]} <b>{data.counts[s]}</b>
              </Link>
            ))}
            <Link href="/admin/enquiries?status=trash" aria-current={trash ? "page" : undefined} className="a-tab-trash">
              <Trash2 /> Trash
            </Link>
          </nav>
        )}
        {!trash && data && data.items.length > 0 && (
          <button
            type="button"
            className="a-btn a-btn--sm a-btn--ghost a-selectall"
            onClick={() => setPicked(allPicked ? new Set() : new Set(data.items.map((e) => e.id)))}
          >
            {allPicked ? "Clear selection" : "Select all"}
          </button>
        )}
        <label className="a-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Search enquiries</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, message" />
        </label>
      </div>

      {selected.length > 0 && (
        <div className="a-bulkbar" role="region" aria-label="Selected enquiries">
          <strong>{selected.length} selected</strong>
          <div className="a-bulkbar-actions">
            <button type="button" className="a-btn a-btn--sm a-btn--ghost" onClick={() => bulk({ status: "read" }, "Marked as read:")}>
              <MailOpen /> Mark read
            </button>
            <button type="button" className="a-btn a-btn--sm a-btn--ghost" onClick={() => bulk({ status: "replied" }, "Marked as replied:")}>
              <CheckCheck /> Replied
            </button>
            {filter !== "archived" && (
              <button type="button" className="a-btn a-btn--sm a-btn--ghost" onClick={() => bulk({ status: "archived" }, "Archived")}>
                <Archive /> Archive
              </button>
            )}
            <button type="button" className="a-btn a-btn--sm a-btn--danger" onClick={() => bulk({ delete: true }, "Deleted")}>
              <Trash2 /> Delete
            </button>
          </div>
        </div>
      )}

      {trash && data ? (
        <EnquiryTrash items={data.items} reload={reload} />
      ) : error ? (
        <AdminError message={error.message} />
      ) : !data ? (
        <AdminLoading />
      ) : data.items.length === 0 ? (
        <div className="a-card a-empty-card">
          <p>
            {q
              ? `Nothing matches “${q}”.`
              : filter
                ? `No ${LABELS[filter].toLowerCase()} enquiries.`
                : "Your inbox is empty. New enquiries from the website appear here — and in your email once it's connected in Settings."}
          </p>
        </div>
      ) : (
        <div className="a-card a-card--flush">
          <table className="a-table a-table--cards a-table--enquiries">
            <thead>
              <tr>
                <th scope="col" className="a-cell-pick">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allPicked}
                    onChange={() => setPicked(allPicked ? new Set() : new Set(data.items.map((e) => e.id)))}
                  />
                </th>
                <th scope="col">From</th>
                <th scope="col">Service</th>
                <th scope="col">Budget / deadline</th>
                <th scope="col">Received</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id} className={e.status === "new" ? "is-unread" : undefined}>
                  <td className="a-cell-pick">
                    <input type="checkbox" aria-label={`Select enquiry from ${e.name}`} checked={picked.has(e.id)} onChange={() => toggle(e.id)} />
                  </td>
                  <td className="a-cell-main">
                    <Link href={`/admin/enquiries/${e.id}`} className="a-enq">
                      <strong>
                        {e.status === "new" && <span className="a-dot a-dot--new" aria-label="New" />} {e.name}
                      </strong>
                      <small>
                        {e.company ? `${e.company} · ` : ""}
                        {e.email}
                      </small>
                      <span className="a-enq-snippet">{e.description}</span>
                    </Link>
                  </td>
                  <td data-label="Service">{serviceLabel(e.service)}</td>
                  <td className="a-muted" data-label="Budget">
                    {[e.budget, e.deadline].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="a-nowrap" data-label="Received">
                    {formatDateTime(e.createdAt)}
                    <small className="a-block a-muted">{enquiryRef(e.id)}</small>
                  </td>
                  <td>
                    <span className={`a-badge a-badge--${e.status}`}>{LABELS[e.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* Deleted enquiries wait here for 30 days. */
function EnquiryTrash({ items, reload }: { items: Enquiry[]; reload: () => void }) {
  if (items.length === 0) {
    return (
      <div className="a-card a-empty-card">
        <p>The trash is empty. Deleted enquiries stay here for 30 days.</p>
      </div>
    );
  }
  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done);
    } catch {
      toast("That didn't work — try again.", "error");
    }
    reload();
  };
  return (
    <ul className="a-card a-trash">
      {items.map((e) => (
        <li key={e.id}>
          <span>
            <strong>{e.name}</strong>
            <small>
              {enquiryRef(e.id)} · {serviceLabel(e.service)} · {e.email}
            </small>
          </span>
          <span className="a-trash-actions">
            <button type="button" className="a-btn a-btn--sm" onClick={() => run(() => restoreEnquiries([e.id]), "Enquiry restored.")}>
              <RotateCcw /> Restore
            </button>
            <button
              type="button"
              className="a-btn a-btn--sm a-btn--danger"
              onClick={async () => {
                const ok = await confirmDialog({ title: `Delete ${e.name}'s enquiry forever?`, message: "This can't be undone.", confirmLabel: "Delete forever", danger: true });
                if (ok) await run(() => purgeEnquiry(e.id), "Deleted for good.");
              }}
            >
              Delete forever
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}