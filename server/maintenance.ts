import fs from "node:fs";
import path from "node:path";
import { isLocalDb, vacuumInto } from "./db";
import { failedEmailEnquiries, purgeDeletedEnquiries, setEnquiryEmailStatus } from "./enquiries";
import { mailProvider, sendEnquiryNotification } from "./mail";
import { purgeDeletedMedia, sweepOrphanUploads } from "./media";
import { purgeDeletedProjects } from "./projects";
import { DATA_DIR } from "./storage";

/*
 * Housekeeping — every few hours on a long-running server, daily via Vercel Cron:
 *  - empties the trash (projects/enquiries after 30 days, media after a day)
 *  - removes uploads nothing points at
 *  - retries enquiry emails that failed (e.g. Gmail was briefly unreachable)
 *  - keeps a daily copy of the database for the last 7 days in DATA_DIR/snapshots
 */

const SNAPSHOT_DIR = path.join(DATA_DIR, "snapshots");
const SNAPSHOT_KEEP = 7;

async function snapshotDaily() {
  // Hosted Turso keeps its own point-in-time backups; local files get a daily copy here.
  if (!isLocalDb) return;
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);
  const file = path.join(SNAPSHOT_DIR, `visuals-${today}.db`);
  if (!fs.existsSync(file)) {
    await vacuumInto(file);
    console.log(`Saved database snapshot ${path.basename(file)}.`);
  }
  const old = fs
    .readdirSync(SNAPSHOT_DIR)
    .filter((f) => /^visuals-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort()
    .reverse()
    .slice(SNAPSHOT_KEEP);
  for (const f of old) fs.rmSync(path.join(SNAPSHOT_DIR, f), { force: true });
}

async function retryFailedEmails() {
  if (!await mailProvider()) return;
  for (const e of await failedEmailEnquiries()) {
    // email_status keeps a count: "failed: …" → "failed (2): …"; give up after three tries.
    const tries = Number(e.emailStatus.match(/^failed \((\d+)\)/)?.[1] ?? 1);
    if (tries >= 3) continue;
    try {
      await sendEnquiryNotification(e);
      await setEnquiryEmailStatus(e.id, "sent (retried)");
    } catch (err) {
      await setEnquiryEmailStatus(e.id, `failed (${tries + 1}): ${err instanceof Error ? err.message : "unknown error"}`);
    }
  }
}

export async function runMaintenance() {
  try {
    const projects = await purgeDeletedProjects();
    const enquiries = await purgeDeletedEnquiries();
    const media = await purgeDeletedMedia();
    const files = await sweepOrphanUploads();
    if (projects || enquiries || media) console.log(`Emptied trash: ${projects} project(s), ${enquiries} enquiry(ies), ${media} file(s).`);
    if (files) console.log(`Removed ${files} unused upload${files === 1 ? "" : "s"}.`);
    await snapshotDaily();
    await retryFailedEmails();
  } catch (err) {
    console.error("Maintenance failed:", err);
  }
}
