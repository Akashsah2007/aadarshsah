import path from "node:path";
import fs from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { CLOUDINARY_MAX, CLOUDINARY_VIDEO } from "@/lib/cloudinary";
import type { UploadPlan } from "@/lib/payloads";

/*
 * Everything the site writes at runtime lives under one directory so it can be
 * mounted as a persistent volume on any host (VPS, Docker, Railway, Render…).
 * Override with DATA_DIR; defaults to ./storage next to package.json.
 */
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "storage");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const DB_PATH = path.join(DATA_DIR, "visuals.db");

export function ensureDirs() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/** Upload size cap in bytes (MAX_UPLOAD_MB, default 1024 MB). */
export const MAX_UPLOAD_BYTES = Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 1024) * 1024 * 1024;

export const UPLOAD_TYPES: Record<string, { ext: string; kind: "image" | "video" }> = {
  "image/jpeg": { ext: "jpg", kind: "image" },
  "image/png": { ext: "png", kind: "image" },
  "image/webp": { ext: "webp", kind: "image" },
  "image/gif": { ext: "gif", kind: "image" },
  "image/avif": { ext: "avif", kind: "image" },
  "video/mp4": { ext: "mp4", kind: "video" },
  "video/webm": { ext: "webm", kind: "video" },
  "video/quicktime": { ext: "mov", kind: "video" },
};

export const MIME_BY_EXT: Record<string, string> = Object.fromEntries(
  Object.entries(UPLOAD_TYPES).map(([mime, { ext }]) => [ext, mime])
);

/** Uploaded files are referenced by URL as /media/<name>. */
export const UPLOAD_NAME_RE = /^[a-z0-9]+-[a-f0-9]{12}\.(jpg|png|webp|gif|avif|mp4|webm|mov)$/;

export function uploadPathFromUrl(url: string): string | null {
  if (!url.startsWith("/media/")) return null;
  const name = url.slice("/media/".length);
  return UPLOAD_NAME_RE.test(name) ? path.join(UPLOAD_DIR, name) : null;
}

/* ---------- Where uploaded files live ---------- */

/*
 * With BLOB_READ_WRITE_TOKEN set (Vercel), uploads go straight from the browser
 * to Vercel Blob and are referenced by their https://….blob.vercel-storage.com
 * URL. Otherwise they're files in UPLOAD_DIR served at /media/<name>.
 */
export const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;

/*
 * Vercel's functions have a read-only disk. There, a photo sent to this server goes to the connected Blob
 * store (newer stores have no token: Vercel signs the function in, and only BLOB_STORE_ID is set) or, if
 * that fails, into the database. So a photo always has somewhere to go.
 */
export const noDisk = !!process.env.VERCEL || process.env.UPLOADS_IN_DATABASE === "1";
const useSignedInBlob = !!process.env.VERCEL && !useBlob && !!process.env.BLOB_STORE_ID;
/** Vercel doesn't pass on requests larger than 4.5 MB. */
export const SERVER_FILE_MAX = 4_000_000;

/*
 * Vercel blocks a whole Blob store (uploads and every public file) when it passes its plan's limits.
 * The store then answers 403 to any address, even one that doesn't exist, so one tiny request tells.
 */
const BLOB_HOST = (() => {
  const id = (process.env.BLOB_READ_WRITE_TOKEN ?? "").match(/^vercel_blob_rw_([A-Za-z0-9]+)_/)?.[1];
  return id ? `https://${id.toLowerCase()}.public.blob.vercel-storage.com` : null;
})();
let blobCheck: { at: number; blocked: Promise<boolean> } | undefined;
export function blobBlocked(): Promise<boolean> {
  if (!BLOB_HOST) return Promise.resolve(false);
  if (!blobCheck || Date.now() - blobCheck.at > 5 * 60_000) {
    blobCheck = {
      at: Date.now(),
      blocked: fetch(`${BLOB_HOST}/media/status-check`, { method: "HEAD", signal: AbortSignal.timeout(5000) }).then(
        (r) => r.status === 403,
        () => {
          blobCheck = undefined; // no answer says nothing about the store: ask again next time
          return false;
        }
      ),
    };
  }
  return blobCheck.blocked;
}

/*
 * With CLOUDINARY_URL set (cloudinary://key:secret@cloud, from the Cloudinary dashboard), video uploads
 * go from the browser straight to Cloudinary, which turns them into small web-ready H.264 and serves
 * them from a global CDN. Photos go to Blob or disk, and to Cloudinary while Blob is blocked or not set up on Vercel.
 */
const cloudinary = (() => {
  // Found anywhere in the value: it's often pasted with quotes or with "CLOUDINARY_URL=" in front.
  const m = (process.env.CLOUDINARY_URL ?? "").match(/cloudinary:\/\/([^:@\s"'<>]+):([^:@\s"'<>]+)@([\w-]+)/);
  return m ? { key: m[1], secret: m[2], cloud: m[3] } : null;
})();
export const useCloudinary = !!cloudinary;
export const CLOUDINARY_FOLDER = "visuals-by-addy";

/** Does Cloudinary accept the key? Asked at most every five minutes. */
let cloudinaryCheck: { at: number; works: Promise<boolean> } | undefined;
export function cloudinaryWorks(): Promise<boolean> {
  if (!cloudinary) return Promise.resolve(false);
  if (!cloudinaryCheck || Date.now() - cloudinaryCheck.at > 5 * 60_000) {
    cloudinaryCheck = {
      at: Date.now(),
      works: cloudinaryAdmin("/ping", { signal: AbortSignal.timeout(5000) }).then(
        (r) => {
          if (!r.ok) console.warn(`Cloudinary refused the key in CLOUDINARY_URL (${r.status}).`);
          return r.ok;
        },
        () => {
          cloudinaryCheck = undefined; // no answer: ask again next time
          return false;
        }
      ),
    };
  }
  return cloudinaryCheck.works;
}

/** Where uploads go right now, and the largest each place takes. */
export async function uploadPlan(): Promise<UploadPlan> {
  const cloud = await cloudinaryWorks();
  const uploadTo = useBlob && !(await blobBlocked()) ? "blob" : cloud && (useBlob || noDisk) ? "cloudinary" : "server";
  const videosTo = cloud ? "cloudinary" : null;
  const max = (to: string, kind: "photo" | "video") => (to === "cloudinary" ? CLOUDINARY_MAX[kind] : to === "server" && noDisk ? SERVER_FILE_MAX : null);
  return { uploadTo, videosTo, maxPhoto: max(uploadTo, "photo"), maxVideo: max(videosTo ?? uploadTo, "video") };
}

/** Which storage a photo would end up in, for the health check. */
export async function photoStore(): Promise<string> {
  const { uploadTo } = await uploadPlan();
  if (uploadTo !== "server") return uploadTo;
  if (!noDisk) return "disk";
  return (await signedInBlobWorks()) ? "blob" : "database";
}
let blobSignIn: { at: number; works: Promise<boolean> } | undefined;
function signedInBlobWorks(): Promise<boolean> {
  if (!useSignedInBlob) return Promise.resolve(false);
  if (!blobSignIn || Date.now() - blobSignIn.at > 5 * 60_000) {
    const works = import("@vercel/blob")
      .then(({ list }) => list({ prefix: "media/", limit: 1, abortSignal: AbortSignal.timeout(5000) }))
      .then(
        () => true,
        (err: unknown) => {
          console.warn("The connected Blob store can't be used:", err instanceof Error ? err.message : err);
          return false;
        }
      );
    blobSignIn = { at: Date.now(), works };
  }
  return blobSignIn.works;
}

/** Stores a file that was sent to this server when there's no disk to put it on. Returns its address. */
export async function storeWithoutDisk(name: string, mime: string, data: Buffer): Promise<string> {
  if (useSignedInBlob) {
    try {
      const { put } = await import("@vercel/blob");
      const { url } = await put(`media/${name}`, data, { access: "public", contentType: mime, addRandomSuffix: false, abortSignal: AbortSignal.timeout(20_000) });
      if (isBlobUrl(url)) return url;
    } catch (err) {
      console.warn("The Blob store refused a file, so it's kept in the database:", err instanceof Error ? err.message : err);
    }
  }
  const { run } = await import("./db");
  await run("INSERT INTO files (name, mime, size, data, created_at) VALUES (?, ?, ?, ?, ?)", name, mime, data.length, data, Date.now());
  return `/media/${name}`;
}

/** An upload kept in the database, if it's there. */
export async function databaseFile(name: string): Promise<{ data: Buffer; createdAt: number } | null> {
  const { get } = await import("./db");
  const row = await get<{ data: ArrayBuffer; created_at: number }>("SELECT data, created_at FROM files WHERE name = ?", name);
  return row ? { data: Buffer.from(row.data), createdAt: row.created_at } : null;
}

const BLOB_URL_RE = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/media\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp|gif|avif|mp4|webm|mov)$/i;

/** Our uploads in Vercel Blob, as opposed to files on this server's disk. */
export function isBlobUrl(url: string): boolean {
  return BLOB_URL_RE.test(url);
}

/** An asset in this site's Cloudinary folder (original or any transformed version of it). */
export function cloudinaryAsset(url: string): { type: "image" | "video"; publicId: string } | null {
  if (!cloudinary) return null;
  const m = url.match(new RegExp(`^https://res\\.cloudinary\\.com/${cloudinary.cloud}/(image|video)/upload/(?:.*/)?(${CLOUDINARY_FOLDER}/[A-Za-z0-9_-]+)(?:\\.[a-z0-9]+)?$`));
  return m ? { type: m[1] as "image" | "video", publicId: m[2] } : null;
}

const cloudinarySign = (params: Record<string, string | number>) =>
  createHash("sha1")
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join("&") + cloudinary!.secret
    )
    .digest("hex");

const cloudinaryAdmin = (path: string, init: RequestInit = {}) =>
  fetch(`https://api.cloudinary.com/v1_1/${cloudinary!.cloud}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Basic ${Buffer.from(`${cloudinary!.key}:${cloudinary!.secret}`).toString("base64")}` },
  });

/** Signed fields for one browser upload straight to Cloudinary (valid for about an hour). */
export function cloudinaryUploadForm(kind: "image" | "video"): { uploadUrl: string; fields: Record<string, string> } {
  const params: Record<string, string | number> = {
    // The full id rather than a folder: accounts differ in whether a folder becomes part of the file's address.
    public_id: `${CLOUDINARY_FOLDER}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`,
    timestamp: Math.floor(Date.now() / 1000),
    ...(kind === "video"
      ? {
          // Cloudinary's free plan only converts large videos ahead of time, so the versions the site shows are requested at upload.
          eager: `${CLOUDINARY_VIDEO.play}/mp4|${CLOUDINARY_VIDEO.poster}/jpg|${CLOUDINARY_VIDEO.thumb}/jpg`,
          eager_async: "true",
        }
      : // Cloudinary checks the file's contents against this list (no SVG, PDF…).
        { allowed_formats: "jpg,png,webp,gif,avif" }),
  };
  const fields = Object.fromEntries(Object.entries({ ...params, api_key: cloudinary!.key, signature: cloudinarySign(params) }).map(([k, v]) => [k, String(v)]));
  return { uploadUrl: `https://api.cloudinary.com/v1_1/${cloudinary!.cloud}/${kind}/upload`, fields };
}

/** Is this one of our stored uploads (local file, Blob or Cloudinary), and does it exist? */
export async function mediaExists(url: string): Promise<boolean> {
  const asset = cloudinaryAsset(url);
  // Transformed versions (e.g. a video's poster) may still be rendering; the original's existence is what counts.
  if (asset) return cloudinaryAdmin(`/resources/${asset.type}/upload/${asset.publicId}`).then((r) => r.ok, () => false);
  if (isBlobUrl(url)) {
    const { head } = await import("@vercel/blob");
    return head(url).then(
      () => true,
      () => false
    );
  }
  const file = uploadPathFromUrl(url);
  if (!file) return false;
  if (fs.existsSync(file)) return true;
  const { get } = await import("./db");
  return !!(await get("SELECT 1 FROM files WHERE name = ?", path.basename(file)));
}

/** The first `n` bytes of an upload (to check what kind of file it really is). */
export async function readMediaHead(url: string, n = 16): Promise<Buffer> {
  if (isBlobUrl(url)) {
    const res = await fetch(url, { headers: { Range: `bytes=0-${n - 1}` } });
    return Buffer.from(await res.arrayBuffer()).subarray(0, n);
  }
  const file = uploadPathFromUrl(url);
  if (!file) return Buffer.alloc(0);
  if (!fs.existsSync(file)) return (await databaseFile(path.basename(file)))?.data.subarray(0, n) ?? Buffer.alloc(0);
  const fh = await fs.promises.open(file, "r");
  try {
    const buf = Buffer.alloc(n);
    const { bytesRead } = await fh.read(buf, 0, n, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

export async function removeMediaFile(url: string) {
  const asset = cloudinaryAsset(url);
  if (asset) {
    const params = { invalidate: "true", public_id: asset.publicId, timestamp: Math.floor(Date.now() / 1000) };
    const body = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), api_key: cloudinary!.key, signature: cloudinarySign(params) });
    await fetch(`https://api.cloudinary.com/v1_1/${cloudinary!.cloud}/${asset.type}/destroy`, { method: "POST", body }).catch(() => {});
    return;
  }
  // Files in Vercel Blob are never deleted automatically: the store holds the site's original
  // photos and videos, and every link to them must keep working when it's unblocked.
  if (isBlobUrl(url)) return;
  const file = uploadPathFromUrl(url);
  if (!file) return;
  const { run } = await import("./db");
  await run("DELETE FROM files WHERE name = ?", path.basename(file));
  if (!noDisk) await fs.promises.rm(file, { force: true });
}

/*
 * Hard ceiling on everything stored. The free Vercel Blob plan blocks the whole store
 * (every image and video on the site) once it passes 1 GB, so uploads stop short of it.
 */
export const STORAGE_CAP_BYTES = (Number(process.env.STORAGE_CAP_MB) || 980) * 1000 * 1000;

// Listing a Blob store counts toward its monthly limits, and one upload asks several times: remember the answer for a minute.
let blobTotal: { at: number; bytes: number } | undefined;
async function storedBytes(): Promise<number> {
  if (useBlob && blobTotal && Date.now() - blobTotal.at < 60_000) return blobTotal.bytes;
  // Nothing more goes into a blocked store, so what's in it doesn't use up room for new uploads.
  if (useBlob && (await blobBlocked())) return 0;
  const bytes = (await listStoredMedia()).reduce((sum, f) => sum + f.size, 0) + (useSignedInBlob ? await signedInBlobBytes() : 0);
  if (useBlob) blobTotal = { at: Date.now(), bytes };
  return bytes;
}

/** Counted from the site's own records, which cost nothing to read. */
async function signedInBlobBytes(): Promise<number> {
  const { get } = await import("./db");
  return (await get<{ n: number }>("SELECT COALESCE(SUM(size), 0) AS n FROM media WHERE src LIKE 'https://%.public.blob.vercel-storage.com/%'"))?.n ?? 0;
}

/** Everything in the storage that takes new uploads (Blob or disk, plus Cloudinary) counts toward the cap. */
export async function storageUsage(): Promise<{ used: number; cap: number }> {
  const [photos, videos] = await Promise.all([
    storedBytes().catch(() => 0),
    // Cloudinary reports its own total; no need to list every file.
    cloudinary
      ? cloudinaryAdmin("/usage")
          .then((r) => (r.ok ? (r.json() as Promise<{ storage?: { usage?: number } }>) : ({} as { storage?: { usage?: number } })))
          .then((u) => u.storage?.usage ?? 0, () => 0)
      : 0,
  ]);
  return { used: photos + videos, cap: STORAGE_CAP_BYTES };
}

/** Every upload in Blob or on disk with its age, for the unused-file sweep. (Cloudinary videos are removed with their media instead.) */
export async function listStoredMedia(): Promise<{ url: string; size: number; uploadedAt: number }[]> {
  const out: { url: string; size: number; uploadedAt: number }[] = [];
  if (useBlob) {
    const { list } = await import("@vercel/blob");
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: "media/", cursor, limit: 1000 });
      for (const b of page.blobs) out.push({ url: b.url, size: b.size, uploadedAt: new Date(b.uploadedAt).getTime() });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  }
  const { all } = await import("./db");
  for (const f of await all<{ name: string; size: number; created_at: number }>("SELECT name, size, created_at FROM files")) {
    out.push({ url: `/media/${f.name}`, size: f.size, uploadedAt: f.created_at });
  }
  let names: string[];
  try {
    names = await fs.promises.readdir(UPLOAD_DIR);
  } catch {
    return out;
  }
  for (const name of names) {
    if (!UPLOAD_NAME_RE.test(name)) continue;
    try {
      const st = await fs.promises.stat(path.join(UPLOAD_DIR, name));
      out.push({ url: `/media/${name}`, size: st.size, uploadedAt: st.mtimeMs });
    } catch {
      // removed meanwhile
    }
  }
  return out;
}
