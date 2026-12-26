import path from "node:path";

/*
 * Load .env.local, then .env, before anything reads process.env.
 * Variables already set by the host win over the files.
 *
 * Safety: credentials for the hosted database and file storage are never taken
 * from these files unless USE_REMOTE_STORAGE=1. Otherwise `npm run dev`, the tests
 * and any other local run could silently read and write the live site's data
 * just because a copy of its keys sits in .env.local (e.g. from `vercel env pull`).
 * Real environment variables (what Vercel and other hosts set) always work.
 */
const REMOTE_KEYS = ["TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN", "BLOB_READ_WRITE_TOKEN", "BLOB_STORE_ID", "CLOUDINARY_URL"];
const fromHost = new Set(Object.keys(process.env));

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(process.cwd(), file));
  } catch {
    /* file not present */
  }
}

if (process.env.USE_REMOTE_STORAGE !== "1") {
  for (const key of REMOTE_KEYS) {
    if (!fromHost.has(key) && process.env[key]) {
      delete process.env[key];
      console.warn(`Ignoring ${key} from a .env file: running on local storage. Set USE_REMOTE_STORAGE=1 to use it.`);
    }
  }
}
