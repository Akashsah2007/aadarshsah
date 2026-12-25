import { CLOUDINARY_MAX, cloudinaryUrls } from "./cloudinary";
import type { PhotoUploadTarget } from "./payloads";

/*
 * Browser-side upload helpers. Before anything is sent, the file is opened
 * locally to read its true dimensions (so its aspect ratio is stored
 * automatically) and to make a lightweight still: a poster frame for video, a
 * downscaled preview for large images, and a ~640px thumbnail for grids.
 */

export const ACCEPTED = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
};

export interface Inspected {
  kind: "image" | "video";
  width: number;
  height: number;
  duration: number;
  preview: Blob | null;
  /** Small still for grids and lists (phones download this instead of the full preview). */
  thumb: Blob | null;
  warning?: string;
}

const PREVIEW_MAX = 1600;
const THUMB_MAX = 640;

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function toPreview(source: CanvasImageSource, w: number, h: number, keepAlpha: boolean, max = PREVIEW_MAX, quality = 0.86): Promise<Blob | null> {
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  if (!keepAlpha) {
    ctx.fillStyle = "#F6F1E7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  // WebP where the browser can encode it (keeps transparency); JPEG otherwise.
  const webp = await canvasBlob(canvas, "image/webp", quality);
  if (webp && webp.type === "image/webp") return webp;
  if (keepAlpha) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#F6F1E7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvasBlob(canvas, "image/jpeg", quality);
}

/** Cloudinary's free plan refuses very big photos, so those are scaled down here first (still sharp at full screen on a 4K display). */
export async function fitPhotoForCloudinary(file: File): Promise<File> {
  if (!ACCEPTED.image.includes(file.type)) return file;
  const tooHeavy = file.size > CLOUDINARY_MAX.photo;
  if (file.type === "image/gif") {
    if (tooHeavy) throw new Error("GIFs can be up to 10 MB. Export it as an MP4 instead: it looks better and loads faster.");
    return file;
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file; // unreadable: inspectFile explains why
  try {
    const { width, height } = bitmap;
    if (!tooHeavy && width * height <= CLOUDINARY_MAX.photoPixels) return file;
    const alpha = file.type !== "image/jpeg";
    for (const [max, quality] of [[4096, 0.92], [4096, 0.82], [3000, 0.8]]) {
      const blob = await toPreview(bitmap, width, height, alpha, max, quality);
      if (blob && blob.size <= CLOUDINARY_MAX.photo) return new File([blob], file.name, { type: blob.type });
    }
  } finally {
    bitmap.close();
  }
  throw new Error("This photo is too large. Export it as a JPG under 10 MB.");
}

function inspectImage(file: File): Promise<Inspected> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      let preview: Blob | null = null;
      // Big or heavy stills get a light preview for grids; GIFs stay animated.
      if (file.type !== "image/gif" && (Math.max(width, height) > 2000 || file.size > 1.5 * 1024 * 1024)) {
        preview = await toPreview(img, width, height, file.type === "image/png" || file.type === "image/webp");
      }
      const thumb =
        file.type !== "image/gif" && Math.max(width, height) > THUMB_MAX * 1.25
          ? await toPreview(img, width, height, file.type === "image/png" || file.type === "image/webp", THUMB_MAX)
          : null;
      URL.revokeObjectURL(url);
      resolve({ kind: "image", width, height, duration: 0, preview, thumb });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image couldn't be opened. Try exporting it as JPG or PNG."));
    };
    img.src = url;
  });
}

function inspectVideo(file: File): Promise<Inspected> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    let settled = false;
    const done = (r: Inspected) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      resolve(r);
    };
    const unreadable: Inspected = {
      kind: "video",
      width: 0,
      height: 0,
      duration: 0,
      preview: null,
      thumb: null,
      warning:
        "This browser couldn't read the video, so its size will be detected on the site instead. For playback everywhere, export as MP4 (H.264).",
    };
    const timer = window.setTimeout(() => done(unreadable), 20000);
    video.onerror = () => {
      window.clearTimeout(timer);
      done(unreadable);
    };
    let probing = false;
    const seekToFrame = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      video.currentTime = Math.min(1, duration * 0.25 || 0);
    };
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) return seekToFrame();
      // Screen recordings and browser-made WebM often have no length in the header;
      // seeking past the end makes the browser work it out.
      probing = true;
      video.currentTime = 1e9;
    };
    video.onseeked = async () => {
      if (probing) {
        probing = false;
        return seekToFrame();
      }
      window.clearTimeout(timer);
      const width = video.videoWidth;
      const height = video.videoHeight;
      const preview = width && height ? await toPreview(video, width, height, false) : null;
      const thumb = width && height && Math.max(width, height) > THUMB_MAX * 1.25 ? await toPreview(video, width, height, false, THUMB_MAX) : null;
      done({ kind: "video", width, height, duration: Number.isFinite(video.duration) ? video.duration : 0, preview, thumb });
    };
    video.src = url;
  });
}

/* ---------- Privacy: strip camera metadata (GPS, device, owner) from JPEG photos ---------- */

/** EXIF orientation (1–8) from an APP1 segment, or 1 when absent/unreadable. */
function exifOrientation(view: DataView, start: number, length: number): number {
  // "Exif\0\0" then a TIFF header.
  if (view.getUint32(start) !== 0x45786966) return 1;
  const tiff = start + 6;
  const little = view.getUint16(tiff) === 0x4949;
  const ifd = tiff + view.getUint32(tiff + 4, little);
  if (ifd + 2 > start + length) return 1;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > start + length) break;
    if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little) || 1;
  }
  return 1;
}

/**
 * Returns the photo without its EXIF/XMP/IPTC blocks. If the photo relies on an
 * orientation flag (most phone shots), it's redrawn upright instead, since
 * dropping the flag would turn it sideways. Colour profiles (ICC) are kept.
 */
export async function stripPhotoMetadata(file: File): Promise<File> {
  if (file.type !== "image/jpeg") return file;
  const buf = await file.arrayBuffer();
  const view = new DataView(buf);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return file;
  const keep: Uint8Array[] = [new Uint8Array(buf, 0, 2)];
  let orientation = 1;
  let removed = false;
  let pos = 2;
  while (pos + 4 <= view.byteLength) {
    const marker = view.getUint16(pos);
    if ((marker & 0xff00) !== 0xff00) return file; // not a JPEG we understand — leave it alone
    if (marker === 0xffda) {
      keep.push(new Uint8Array(buf, pos)); // start of image data: copy the rest verbatim
      break;
    }
    const len = view.getUint16(pos + 2);
    if (marker === 0xffe1 || marker === 0xffed) {
      if (marker === 0xffe1) orientation = Math.max(orientation, exifOrientation(view, pos + 4, len - 2));
      removed = true;
    } else keep.push(new Uint8Array(buf, pos, len + 2));
    pos += len + 2;
  }
  if (!removed) return file;
  if (orientation !== 1) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
      bitmap.close();
      const blob = await canvasBlob(canvas, "image/jpeg", 0.93);
      if (blob) return new File([blob], file.name, { type: "image/jpeg" });
    } catch {
      return file; // too large for this browser to redraw — upload as is
    }
  }
  return new File(keep as BlobPart[], file.name, { type: "image/jpeg" });
}

export async function inspectFile(file: File): Promise<Inspected> {
  if (ACCEPTED.image.includes(file.type)) return inspectImage(file);
  if (ACCEPTED.video.includes(file.type)) return inspectVideo(file);
  if (/\.(heic|heif)$/i.test(file.name)) throw new Error("HEIC photos aren't supported by most browsers. Export as JPG first.");
  throw new Error("Unsupported file. Use JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV.");
}

export interface UploadResult {
  url: string;
  size: number;
  mime: string;
  kind: "image" | "video";
  /** Set when the storage makes its own still/preview versions (Cloudinary), so none are uploaded. */
  poster?: string;
  thumb?: string;
  /** Measured by the storage, for files this browser couldn't open (e.g. HEVC video). */
  width?: number;
  height?: number;
  duration?: number;
}

/*
 * Set from /api/admin/me, and again before each upload: photos go to this server or straight to
 * Vercel Blob, or to Cloudinary while Blob is blocked; videos go straight to Cloudinary when it's
 * set up (it converts them to light, web-ready H.264).
 */
let uploadTarget: PhotoUploadTarget = "server";
let videoTarget: "cloudinary" | null = null;
export function setUploadTarget(photos: PhotoUploadTarget, videos: "cloudinary" | null = videoTarget) {
  uploadTarget = photos;
  videoTarget = videos;
}
/** Will a file of this type be stored in Cloudinary? */
export const goesToCloudinary = (type: string) => (type.startsWith("video/") ? videoTarget : uploadTarget) === "cloudinary";

/* Cloudinary: the server signs the upload, the browser sends the file straight to Cloudinary. */
async function uploadToCloudinary(blob: Blob, type: string, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<UploadResult> {
  const res = await fetch("/api/admin/cloudinary-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: type, size: blob.size }),
    signal,
  });
  const form = (await res.json().catch(() => ({}))) as { uploadUrl?: string; fields?: Record<string, string>; error?: string };
  if (!res.ok || !form.uploadUrl || !form.fields) throw new Error(form.error || `Upload failed (${res.status})`);
  const data = new FormData();
  for (const [k, v] of Object.entries(form.fields)) data.append(k, v);
  data.append("file", blob);
  const uploaded = await new Promise<{ secure_url: string; public_id: string; resource_type: string; format?: string; bytes: number; width?: number; height?: number; duration?: number }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    xhr.open("POST", form.uploadUrl!);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let body: { secure_url?: string; public_id?: string; resource_type?: string; bytes?: number; error?: { message?: string } } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.secure_url && body.public_id) resolve(body as never);
      else reject(new Error(body.error?.message || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(data);
  });
  const urls = cloudinaryUrls(uploaded);
  return {
    url: urls.src,
    poster: urls.poster,
    thumb: urls.thumb,
    size: uploaded.bytes || blob.size,
    mime: uploaded.resource_type === "image" ? type : "video/mp4",
    kind: uploaded.resource_type === "image" ? "image" : "video",
    width: uploaded.width,
    height: uploaded.height,
    duration: uploaded.duration,
  };
}

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

async function uploadToBlobStore(
  blob: Blob,
  type: string,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal
): Promise<UploadResult> {
  const ext = EXT_BY_MIME[type];
  if (!ext) throw new Error("Unsupported file type.");
  const { upload } = await import("@vercel/blob/client");
  const kind = type.startsWith("video/") ? "video" : "image";
  try {
    const result = await upload(`media/${kind}.${ext}`, blob, {
      access: "public",
      contentType: type,
      handleUploadUrl: "/api/admin/blob-upload",
      multipart: blob.size > 50 * 1024 * 1024,
      abortSignal: signal,
      onUploadProgress: (e) => onProgress?.(e.percentage / 100),
    });
    return { url: result.url, size: blob.size, mime: type, kind };
  } catch (err) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    throw err instanceof Error ? err : new Error("Upload failed");
  }
}

export function uploadBlob(
  blob: Blob,
  type: string,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal
): Promise<UploadResult> {
  if (goesToCloudinary(type)) return uploadToCloudinary(blob, type, onProgress, signal);
  if (uploadTarget === "blocked") {
    return Promise.reject(new Error("Vercel has blocked this site's photo storage (its free limit was passed). Set CLOUDINARY_URL in Vercel, or wait for the block to lift."));
  }
  if (uploadTarget === "blob") return uploadToBlobStore(blob, type, onProgress, signal);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    if (signal?.aborted) return reject(new DOMException("Cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    xhr.open("PUT", "/api/admin/upload");
    xhr.setRequestHeader("Content-Type", type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let body: { url?: string; error?: string; size?: number; mime?: string; kind?: "image" | "video" } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON error page */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.url) {
        resolve({ url: body.url, size: body.size ?? blob.size, mime: body.mime ?? type, kind: body.kind ?? "image" });
      } else {
        reject(new Error(body.error || `Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(blob);
  });
}
