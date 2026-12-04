import { all, get, run, transaction } from "./db";
import { ENQUIRY_STATUSES, enquiryRef, type Enquiry, type EnquiryStatus } from "@/lib/types";

export { ENQUIRY_STATUSES, enquiryRef };
export type { Enquiry, EnquiryStatus };

interface EnquiryRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  service: string;
  budget: string;
  deadline: string;
  description: string;
  reference: string;
  status: string;
  notes: string;
  email_status: string;
  created_at: string;
}

function toEnquiry(r: EnquiryRow): Enquiry {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    company: r.company,
    service: r.service,
    budget: r.budget,
    deadline: r.deadline,
    description: r.description,
    reference: r.reference,
    status: r.status as EnquiryStatus,
    notes: r.notes,
    emailStatus: r.email_status,
    createdAt: r.created_at,
  };
}

export type EnquiryInput = Pick<
  Enquiry,
  "name" | "email" | "phone" | "company" | "service" | "budget" | "deadline" | "description" | "reference"
>;

export async function createEnquiry(input: EnquiryInput, ipHash: string, userAgent: string): Promise<number> {
  const res = await run(
    `INSERT INTO enquiries (name, email, phone, company, service, budget, deadline, description, reference, ip_hash, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.name,
    input.email,
    input.phone,
    input.company,
    input.service,
    input.budget,
    input.deadline,
    input.description,
    input.reference,
    ipHash,
    userAgent.slice(0, 300)
  );
  return res.lastInsertRowid;
}

/** Newest first. Without a status the inbox hides archived ones; `q` searches name, email, company and message. */
export async function listEnquiries(status?: EnquiryStatus, q = ""): Promise<Enquiry[]> {
  const where: string[] = ["deleted_at IS NULL"];
  const args: string[] = [];
  if (status) {
    where.push("status = ?");
    args.push(status);
  } else where.push("status != 'archived'");
  const term = q.trim().slice(0, 100);
  if (term) {
    where.push("(name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR company LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')");
    const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    args.push(like, like, like, like);
  }
  const rows = await all<EnquiryRow>(`SELECT * FROM enquiries WHERE ${where.join(" AND ")} ORDER BY id DESC LIMIT 500`, ...args);
  return rows.map(toEnquiry);
}

export async function getEnquiry(id: number): Promise<Enquiry | null> {
  const row = await get<EnquiryRow>("SELECT * FROM enquiries WHERE id = ? AND deleted_at IS NULL", id);
  return row ? toEnquiry(row) : null;
}

export async function setEnquiryStatus(id: number, status: EnquiryStatus): Promise<boolean> {
  return (await run("UPDATE enquiries SET status = ? WHERE id = ? AND deleted_at IS NULL", status, id)).changes > 0;
}

/** Bulk inbox actions; returns how many changed. */
export async function setEnquiriesStatus(ids: number[], status: EnquiryStatus): Promise<number> {
  return transaction(async () => {
    let n = 0;
    for (const id of ids) if (await setEnquiryStatus(id, status)) n++;
    return n;
  });
}

export async function setEnquiryNotes(id: number, notes: string): Promise<boolean> {
  return (await run("UPDATE enquiries SET notes = ? WHERE id = ? AND deleted_at IS NULL", notes, id)).changes > 0;
}

export async function setEnquiryEmailStatus(id: number, status: string) {
  await run("UPDATE enquiries SET email_status = ? WHERE id = ?", status.slice(0, 300), id);
}

/* Deleting moves an enquiry to the trash for 30 days, so "Undo" can restore it. */
export async function deleteEnquiry(id: number): Promise<boolean> {
  return (await run("UPDATE enquiries SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL", Date.now(), id)).changes > 0;
}

export async function restoreEnquiry(id: number): Promise<boolean> {
  return (await run("UPDATE enquiries SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL", id)).changes > 0;
}

export async function listDeletedEnquiries(): Promise<Enquiry[]> {
  return (await all<EnquiryRow>("SELECT * FROM enquiries WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 500")).map(toEnquiry);
}

/** "Delete forever" from the trash. */
export async function purgeEnquiry(id: number): Promise<boolean> {
  return (await run("DELETE FROM enquiries WHERE id = ? AND deleted_at IS NOT NULL", id)).changes > 0;
}

/** Enquiries whose notification email failed recently (retried by the maintenance job). */
export async function failedEmailEnquiries(maxAgeHours = 48): Promise<Enquiry[]> {
  const rows = await all<EnquiryRow>(
    "SELECT * FROM enquiries WHERE deleted_at IS NULL AND email_status LIKE 'failed%' AND created_at > datetime('now', ?) ORDER BY id",
    `-${maxAgeHours} hours`
  );
  return rows.map(toEnquiry);
}

export async function purgeDeletedEnquiries(maxAgeMs = 30 * 24 * 3600_000): Promise<number> {
  return (await run("DELETE FROM enquiries WHERE deleted_at IS NOT NULL AND deleted_at < ?", Date.now() - maxAgeMs)).changes;
}

export async function enquiryCounts(): Promise<Record<EnquiryStatus | "all", number>> {
  const rows = await all<{ status: EnquiryStatus; n: number }>("SELECT status, COUNT(*) AS n FROM enquiries WHERE deleted_at IS NULL GROUP BY status");
  const out = { new: 0, read: 0, replied: 0, archived: 0, all: 0 };
  for (const r of rows) {
    out[r.status] = r.n;
    out.all += r.n;
  }
  return out;
}
