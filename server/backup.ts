import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { createGzip } from "node:zlib";
import { createClient } from "@libsql/client";
import type { Response } from "express";
import { all, isLocalDb, vacuumInto } from "./db";
import { databaseFile, listStoredMedia, UPLOAD_DIR, UPLOAD_NAME_RE, useBlob } from "./storage";

/*
 * GET /api/admin/backup — one .tar.gz. With a local database it holds a
 * consistent copy of visuals.db (VACUUM INTO, safe while the site runs) and every
 * uploaded file. With a hosted Turso database it holds every table as JSON
 * (Turso itself keeps point-in-time backups), and Blob uploads are listed by URL.
 * Written with Node's own zlib and a minimal ustar writer: nothing to install,
 * and Windows 11, macOS and Linux all open it natively.
 */

const ROOT = "visuals-by-addy-backup";
// Never in a download: signed-in sessions, rate limits, the signing secret, the saved email password.
const SECRET_META = ["app_secret", "mail_config"];
const TABLES = ["meta", "settings", "settings_history", "projects", "media", "enquiries"];

const NOTE_LOCAL = `Restoring this backup
=====================
1. Stop the website.
2. Copy visuals.db and the uploads folder into the site's data folder
   (DATA_DIR, or ./storage by default), replacing what is there.
   Delete any visuals.db-wal / visuals.db-shm files left next to the old database.
3. Start the website again.

Signed-in devices and the saved email password aren't included (for safety):
sign in again and re-enter the email settings in Admin → Settings.
`;

const NOTE_HOSTED = `About this backup
=================
data.json holds every table of the site's database (projects, media, text,
enquiries…). media.txt lists every uploaded file in Vercel Blob by URL — download
any of them from there. The hosted Turso database also keeps its own
point-in-time backups (see the Turso dashboard).

Signed-in devices and the saved email password aren't included (for safety).
`;

function tarHeader(name: string, size: number, mtimeMs: number): Buffer {
  const h = Buffer.alloc(512);
  h.write(name, 0, 100, "utf8");
  h.write("0000644\0", 100);
  h.write("0000000\0", 108);
  h.write("0000000\0", 116);
  h.write(`${size.toString(8).padStart(11, "0")}\0`, 124);
  h.write(`${Math.floor(mtimeMs / 1000).toString(8).padStart(11, "0")}\0`, 136);
  h.write("        ", 148); // checksum is computed with this field as spaces
  h.write("0", 156);
  h.write("ustar\0", 257);
  h.write("00", 263);
  let sum = 0;
  for (const byte of h) sum += byte;
  h.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
  return h;
}

const padding = (size: number) => Buffer.alloc((512 - (size % 512)) % 512);

/** A copy of the local database file without secrets; returns its path. */
async function localSnapshot(): Promise<string> {
  const snapshot = path.join(os.tmpdir(), `vba-backup-${process.pid}-${Date.now()}.db`);
  await vacuumInto(snapshot);
  const copy = createClient({ url: `file:${snapshot}` });
  try {
    await copy.executeMultiple(
      `DELETE FROM sessions; DELETE FROM rate_limits; DELETE FROM meta WHERE key IN (${SECRET_META.map((k) => `'${k}'`).join(", ")}); VACUUM;`
    );
  } finally {
    copy.close();
  }
  return snapshot;
}

export async function streamBackup(res: Response) {
  const snapshot = isLocalDb ? await localSnapshot() : null;

  const stamp = new Date().toISOString().slice(0, 10);
  res.set({
    "Content-Type": "application/gzip",
    "Content-Disposition": `attachment; filename="visuals-by-addy-backup-${stamp}.tar.gz"`,
    "Cache-Control": "no-store",
  });

  // Light compression: the database shrinks well, photos and videos are already compressed.
  const gz = createGzip({ level: 1 });
  gz.pipe(res);
  // If the download is cancelled, stop straight away (the finally below still removes the snapshot).
  let aborted = false;
  const closed = new Promise<void>((resolve) =>
    res.once("close", () => {
      if (!res.writableFinished) aborted = true;
      resolve();
    })
  );
  const write = async (chunk: Buffer) => {
    if (aborted) throw new Error("Download cancelled");
    if (!gz.write(chunk)) await Promise.race([once(gz, "drain"), closed]);
    if (aborted) throw new Error("Download cancelled");
  };
  const addBuffer = async (name: string, data: Buffer) => {
    await write(tarHeader(`${ROOT}/${name}`, data.length, Date.now()));
    await write(data);
    await write(padding(data.length));
  };
  const addFile = async (name: string, file: string) => {
    const stat = await fs.promises.stat(file);
    await write(tarHeader(`${ROOT}/${name}`, stat.size, stat.mtimeMs));
    for await (const chunk of fs.createReadStream(file)) await write(chunk as Buffer);
    await write(padding(stat.size));
  };

  try {
    await addBuffer("RESTORE.txt", Buffer.from(snapshot ? NOTE_LOCAL : NOTE_HOSTED, "utf8"));
    if (snapshot) await addFile("visuals.db", snapshot);
    else {
      const data: Record<string, unknown[]> = {};
      for (const table of TABLES) {
        const rows = await all<Record<string, unknown>>(`SELECT * FROM ${table}`);
        data[table] = table === "meta" ? rows.filter((r) => !SECRET_META.includes(String(r.key))) : rows.map((r) => ({ ...r }));
      }
      await addBuffer("data.json", Buffer.from(JSON.stringify(data, null, 2), "utf8"));
    }
    // Photos kept in the database are in a snapshot already; a hosted database's are added as files.
    if (!snapshot) {
      for (const { name } of await all<{ name: string }>("SELECT name FROM files")) {
        const kept = await databaseFile(name);
        if (kept) await addBuffer(`uploads/${name}`, kept.data);
      }
    }
    if (useBlob) {
      const files = await listStoredMedia();
      await addBuffer("media.txt", Buffer.from(files.map((f) => f.url).join("\n") + "\n", "utf8"));
    } else {
      let names: string[] = [];
      try {
        names = await fs.promises.readdir(UPLOAD_DIR);
      } catch {
        // no uploads yet
      }
      for (const name of names) if (UPLOAD_NAME_RE.test(name)) await addFile(`uploads/${name}`, path.join(UPLOAD_DIR, name));
    }
    await write(Buffer.alloc(1024)); // end-of-archive marker
    gz.end();
  } catch (err) {
    if (!aborted) console.error("Backup failed:", err);
    gz.destroy();
    res.destroy();
  } finally {
    if (snapshot) fs.promises.rm(snapshot, { force: true }).catch(() => {});
  }
}
