import path from "node:path";
import fs from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { CLOUDINARY_VIDEO } from "@/lib/cloudinary";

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
  const m = (process.env.CLOUDINARY_URL ?? "").trim().match(/^cloudinary:\/\/([^:]+):([^@]+)@([\w-]+)/);
  return m ? { key: m[1], secret: m[2], cloud: m[3] } : null;
})();
export const useCloudinary = !!cloudinary;
export const CLOUDINARY_FOLDER = "visuals-by-addy";

export type PhotoTarget = "server" | "blob" | "cloudinary";
/** Where a photo uploaded now should go. "blocked" means there's nowhere: Blob is blocked and there's no Cloudinary. */
export async function photoTarget(): Promise<PhotoTarget | "blocked"> {
  if (!useBlob) return process.env.VERCEL && useCloudinary ? "cloudinary" : "server";
  if (!(await blobBlocked())) return "blob";
  return useCloudinary ? "cloudinary" : "blocked";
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
  return !!file && fs.existsSync(file);
}

/** The first `n` bytes of an upload (to check what kind of file it really is). */
export async function readMediaHead(url: string, n = 16): Promise<Buffer> {
  if (isBlobUrl(url)) {
    const res = await fetch(url, { headers: { Range: `bytes=0-${n - 1}` } });
    return Buffer.from(await res.arrayBuffer()).subarray(0, n);
  }
  const file = uploadPathFromUrl(url);
  if (!file) return Buffer.alloc(0);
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
  if (file) await fs.promises.rm(file, { force: true });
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
  const bytes = (await listStoredMedia()).reduce((sum, f) => sum + f.size, 0);
  if (useBlob) blobTotal = { at: Date.now(), bytes };
  return bytes;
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
