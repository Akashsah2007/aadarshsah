import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import { createClient, type Client, type InArgs, type Transaction } from "@libsql/client";
import { DB_PATH, ensureDirs } from "./storage";
import { DEFAULT_CONTENT } from "@/lib/content-defaults";
import { importEarlierWork } from "./earlier-work";
import { SAMPLE_PROJECTS } from "./seed";

/*
 * SQLite through libSQL. On Vercel (or any host) set TURSO_DATABASE_URL and
 * TURSO_AUTH_TOKEN to use a hosted Turso database; without them the site uses
 * a local file in DATA_DIR, exactly as before — dev, Docker and VPS installs.
 */

type Executor = Pick<Client, "execute">;
export type Arg = string | number | bigint | null | Uint8Array;

/*
 * Schema changes go in MIGRATIONS, never by editing SCHEMA in place: a database
 * at version N runs migrations N+1… once, in one transaction, on start-up.
 */
const MIGRATIONS: ((db: Executor) => Promise<unknown>)[] = [
  /* 1 */ async () => {}, // the base SCHEMA below
  /* 2 */ async (db) => {
    // File clean-up asks "is anything still using this file?" on every delete and sweep.
    await db.execute("CREATE INDEX IF NOT EXISTS media_src ON media(src)");
    await db.execute("CREATE INDEX IF NOT EXISTS media_poster ON media(poster)");
  },
  /* 3 */ async (db) => {
    // A ~640px still per upload, so grids on phones don't download full-size previews.
    await db.execute("ALTER TABLE media ADD COLUMN thumb TEXT NOT NULL DEFAULT ''");
    await db.execute("CREATE INDEX IF NOT EXISTS media_thumb ON media(thumb)");
  },
  /* 4 */ async (db) => {
    // Soft delete: deleted projects and enquiries can be restored with "Undo" (purged after 30 days).
    await db.execute("ALTER TABLE projects ADD COLUMN deleted_at INTEGER");
    await db.execute("ALTER TABLE enquiries ADD COLUMN deleted_at INTEGER");
  },
  /* 5 */ async (db) => {
    // Earlier versions of each content section, so a save can be reverted.
    await db.execute(`CREATE TABLE IF NOT EXISTS settings_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      saved_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    await db.execute("CREATE INDEX IF NOT EXISTS settings_history_key ON settings_history(key, id)");
  },
  /* 6 */ async (db) => {
    // Deleted media waits a day before its files go, so "Undo" works for media too.
    await db.execute("ALTER TABLE media ADD COLUMN deleted_at INTEGER");
  },
  /* 7 */ async (db) => {
    // Where a project lives outside this site (the client's own site, YouTube, Behance…).
    await db.execute("ALTER TABLE projects ADD COLUMN link TEXT NOT NULL DEFAULT ''");
  },
  /* 8 */ async (db) => {
    // Photos kept in the database where the host has no disk and no other storage works (see storage.ts).
    await db.execute(`CREATE TABLE IF NOT EXISTS files (
      name TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL,
      data BLOB NOT NULL,
      created_at INTEGER NOT NULL
    )`);
  },
  /* 9 */ async (db) => {
    // The owner goes by Addy. The old wording stays in each section's history; Google keeps the full name too.
    const old = "value LIKE '%Aadarsh Sah%' AND key IN ('profile', 'about', 'copy')";
    await db.execute(`INSERT INTO settings_history (key, value) SELECT key, value FROM settings WHERE ${old}`);
    await db.execute(`UPDATE settings SET value = REPLACE(REPLACE(value, 'Addy (Aadarsh Sah)', 'Aadarsh Sah'), 'Aadarsh Sah', CASE key WHEN 'copy' THEN 'Addy (Aadarsh Sah)' ELSE 'Addy' END), updated_at = datetime('now') WHERE ${old}`);
    await db.execute("UPDATE media SET alt = 'Addy' WHERE alt = 'Aadarsh Sah'");
  },
];
const SCHEMA_VERSION = MIGRATIONS.length;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  client TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  software TEXT NOT NULL DEFAULT '[]',
  details TEXT NOT NULL DEFAULT '{}',
  featured INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  collab INTEGER NOT NULL DEFAULT 0,
  is_sample INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS projects_category ON projects(category, published);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  slot TEXT NOT NULL DEFAULT 'gallery',
  kind TEXT NOT NULL,
  src TEXT NOT NULL,
  poster TEXT NOT NULL DEFAULT '',
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  duration REAL NOT NULL DEFAULT 0,
  mime TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL DEFAULT 0,
  alt TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS media_project ON media(project_id, slot, sort_order);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  service TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  deadline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT NOT NULL DEFAULT '',
  email_status TEXT NOT NULL DEFAULT 'pending',
  ip_hash TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS enquiries_status ON enquiries(status, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
`;

/* ---------- Connection ---------- */

/** True when the database is a local file (dev, Docker, VPS); false on hosted Turso. */
export const isLocalDb = !process.env.TURSO_DATABASE_URL;

const globalForDb = globalThis as unknown as { __visualsDb?: Client; __visualsReady?: Promise<void> };

function client(): Client {
  if (!globalForDb.__visualsDb) {
    if (isLocalDb) ensureDirs();
    console.log(isLocalDb ? `Database: local file ${DB_PATH}` : `Database: Turso (${new URL(process.env.TURSO_DATABASE_URL!.replace(/^libsql:/, "https:")).host})`);
    globalForDb.__visualsDb = isLocalDb
      ? createClient({ url: `file:${DB_PATH}` })
      : createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return globalForDb.__visualsDb;
}

/** Opens the database and brings its schema up to date (once per process). */
export function dbReady(): Promise<void> {
  globalForDb.__visualsReady ??= (async () => {
    const c = client();
    if (isLocalDb) {
      await c.execute("PRAGMA journal_mode = WAL");
      await c.execute("PRAGMA busy_timeout = 5000");
      await c.execute("PRAGMA synchronous = NORMAL");
    }
    await c.execute("PRAGMA foreign_keys = ON");
    await migrate(c);
    // Extra content, not part of the schema: the site must still open if it can't be added.
    await importEarlierWork(c).catch((err) => console.error("Couldn't add the earlier work:", err));
  })().catch((err) => {
    globalForDb.__visualsReady = undefined; // let the next request try again
    throw err;
  });
  return globalForDb.__visualsReady;
}

async function migrate(c: Client) {
  await c.executeMultiple(SCHEMA);
  const tx = await c.transaction("write");
  try {
    const row = (await tx.execute("SELECT value FROM meta WHERE key = 'schema_version'")).rows[0] as unknown as { value: string } | undefined;
    const current = row ? Number(row.value) || 1 : 0;
    if (current > SCHEMA_VERSION) {
      throw new Error(`The database is from a newer version of the site (schema ${current}). Update the code before starting.`);
    }
    if (current === SCHEMA_VERSION) {
      await tx.rollback();
      return;
    }
    if (current === 0) {
      // Brand-new database: default copy and the sample projects.
      await tx.execute({ sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('app_secret', ?)", args: [randomBytes(32).toString("hex")] });
      for (const [key, value] of Object.entries(DEFAULT_CONTENT)) {
        await tx.execute({ sql: "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", args: [key, JSON.stringify(value)] });
      }
      await seedSamples(tx);
    }
    for (let v = Math.max(current, 1); v < SCHEMA_VERSION; v++) await MIGRATIONS[v](tx);
    await tx.execute({
      sql: "INSERT INTO meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      args: [String(SCHEMA_VERSION)],
    });
    await tx.commit();
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  } finally {
    tx.close();
  }
}

async function seedSamples(db: Executor) {
  for (const [i, p] of SAMPLE_PROJECTS.entries()) {
    const res = await db.execute({
      sql: `INSERT INTO projects (slug, category, title, type, summary, client, year, role, software, details,
                                  featured, published, collab, is_sample, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?)`,
      args: [p.slug, p.category, p.title, p.type, p.summary, p.client, p.year, p.role, JSON.stringify(p.software), JSON.stringify(p.details), p.featured ? 1 : 0, p.collab ? 1 : 0, i],
    });
    const projectId = Number(res.lastInsertRowid);
    for (const [j, m] of p.media.entries()) {
      await db.execute({
        sql: `INSERT INTO media (project_id, slot, kind, src, poster, width, height, mime, alt, caption, sort_order)
              VALUES (?, ?, 'image', ?, '', ?, ?, 'image/svg+xml', ?, ?, ?)`,
        args: [projectId, j === 0 ? "primary" : "gallery", m.src, m.width, m.height, m.alt, m.caption ?? "", j],
      });
    }
  }
}

/* ---------- Queries ---------- */

// Inside transaction(), queries run on that transaction automatically.
const txStore = new AsyncLocalStorage<Transaction>();
const executor = (): Executor => txStore.getStore() ?? client();

/** All rows. */
export async function all<T>(sql: string, ...args: Arg[]): Promise<T[]> {
  await dbReady();
  return (await executor().execute({ sql, args: args as InArgs })).rows as unknown as T[];
}

/** The first row, or undefined. */
export async function get<T>(sql: string, ...args: Arg[]): Promise<T | undefined> {
  return (await all<T>(sql, ...args))[0];
}

/** Writes; returns how many rows changed and the new row id. */
export async function run(sql: string, ...args: Arg[]): Promise<{ changes: number; lastInsertRowid: number }> {
  await dbReady();
  const r = await executor().execute({ sql, args: args as InArgs });
  return { changes: r.rowsAffected, lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
}

/** Runs `fn` atomically. Nested calls join the outer transaction. */
export async function transaction<T>(fn: () => Promise<T>): Promise<T> {
  if (txStore.getStore()) return fn();
  await dbReady();
  const tx = await client().transaction("write");
  try {
    const result = await txStore.run(tx, fn);
    await tx.commit();
    return result;
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  } finally {
    tx.close();
  }
}

/** Snapshot of a local database file (VACUUM INTO). Not available on hosted Turso. */
export async function vacuumInto(file: string) {
  if (!isLocalDb) throw new Error("Snapshots of a hosted database are handled by Turso.");
  await dbReady();
  await client().execute(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
}

export async function closeDb() {
  globalForDb.__visualsDb?.close();
  globalForDb.__visualsDb = undefined;
  globalForDb.__visualsReady = undefined;
}

export async function getMeta(key: string): Promise<string | null> {
  return (await get<{ value: string }>("SELECT value FROM meta WHERE key = ?", key))?.value ?? null;
}

export async function setMeta(key: string, value: string) {
  await run("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
}

/** Server-side secret for signing form tokens. SESSION_SECRET wins when set. */
export async function appSecret(): Promise<string> {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  let secret = await getMeta("app_secret");
  // A database restored from a backup has no stored secret (backups leave it out): make a new one.
  if (!secret) {
    secret = randomBytes(32).toString("hex");
    await setMeta("app_secret", secret);
  }
  return secret;
}
