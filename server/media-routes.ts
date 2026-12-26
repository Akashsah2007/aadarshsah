import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Request, Response } from "express";
import { isAdmin } from "./auth";
import { get } from "./db";
import { publicFileCache } from "./cdn";
import { databaseFile, MAX_UPLOAD_BYTES, MIME_BY_EXT, noDisk, SERVER_FILE_MAX, storeWithoutDisk, UPLOAD_DIR, UPLOAD_NAME_RE, UPLOAD_TYPES, ensureDirs, storageUsage } from "./storage";

/*
 * GET/HEAD /media/:name — uploaded files, with byte-range support.
 * Safari (macOS and iOS) refuses to play video without it.
 */
export async function serveMedia(req: Request, res: Response) {
  const name = String(req.params.name);
  if (!UPLOAD_NAME_RE.test(name)) {
    res.status(404).end("Not found");
    return;
  }
  // Files nothing live points at (deleted, or uploaded but never attached) are only visible to the admin.
  const url = `/media/${name}`;
  const live = await get("SELECT 1 FROM media WHERE (src = ? OR poster = ? OR thumb = ?) AND deleted_at IS NULL LIMIT 1", url, url, url);
  if (!live && !await isAdmin(req)) {
    res.status(404).end("Not found");
    return;
  }
  const file = path.join(UPLOAD_DIR, name);
  let stat: { size: number; mtime: Date };
  let kept: Buffer | null = null;
  try {
    stat = await fs.promises.stat(file);
  } catch {
    const found = await databaseFile(name);
    if (!found) {
      res.status(404).end("Not found");
      return;
    }
    kept = found.data;
    stat = { size: kept.length, mtime: new Date(found.createdAt) };
  }

  const ext = name.split(".").pop()!;
  res.set({
    "Content-Type": MIME_BY_EXT[ext] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Last-Modified": stat.mtime.toUTCString(),
  });
  if (live) publicFileCache(res);
  else res.set("Cache-Control", "private, no-store");

  const range = req.headers.range;
  let start = 0;
  let end = stat.size - 1;
  if (range) {
    const m = range.match(/^bytes=(\d*)-(\d*)$/);
    if (!m || (m[1] === "" && m[2] === "")) {
      res.status(416).set("Content-Range", `bytes */${stat.size}`).end();
      return;
    }
    if (m[1] === "") {
      // Suffix range: the last N bytes.
      start = Math.max(0, stat.size - Number(m[2]));
    } else {
      start = Number(m[1]);
      end = m[2] === "" ? stat.size - 1 : Math.min(Number(m[2]), stat.size - 1);
    }
    if (start > end || start >= stat.size) {
      res.status(416).set("Content-Range", `bytes */${stat.size}`).end();
      return;
    }
    res.status(206).set("Content-Range", `bytes ${start}-${end}/${stat.size}`);
  }
  res.set("Content-Length", String(end - start + 1));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  if (kept) {
    res.end(kept.subarray(start, end + 1));
    return;
  }
  fs.createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
}

/*
 * Phone videos carry GPS and device details in the movie header's "udta"/"meta"
 * boxes. Retyping those boxes to "free" makes every player skip them — the
 * metadata is gone from what anyone sees, and no byte offsets move, so playback
 * is untouched.
 */
async function neutraliseVideoMetadata(file: string) {
  const fh = await fs.promises.open(file, "r+");
  try {
    const size = (await fh.stat()).size;
    const head = Buffer.alloc(16);
    const readBox = async (pos: number) => {
      await fh.read(head, 0, 16, pos);
      let len = head.readUInt32BE(0);
      let hdr = 8;
      if (len === 1) {
        len = Number(head.readBigUInt64BE(8));
        hdr = 16;
      } else if (len === 0) len = size - pos;
      return { len, hdr, type: head.toString("latin1", 4, 8) };
    };
    const walk = async (start: number, end: number, inside: boolean): Promise<void> => {
      for (let pos = start; pos + 8 <= end; ) {
        const box = await readBox(pos);
        if (box.len < 8 || pos + box.len > end) return;
        if (inside && (box.type === "udta" || box.type === "meta")) await fh.write(Buffer.from("free", "latin1"), 0, 4, pos + 4);
        else if (box.type === "moov" || box.type === "trak") await walk(pos + box.hdr, pos + box.len, true);
        pos += box.len;
      }
    };
    await walk(0, size, false);
  } finally {
    await fh.close();
  }
}

/** Does the start of the file match the type the browser declared? */
export function looksLike(head: Buffer, ext: string): boolean {
  const bytes = (at: number, sig: number[]) => sig.every((b, i) => head[at + i] === b);
  const text = (at: number, sig: string) => head.toString("latin1", at, at + sig.length) === sig;
  switch (ext) {
    case "jpg":
      return bytes(0, [0xff, 0xd8, 0xff]);
    case "png":
      return bytes(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "gif":
      return text(0, "GIF87a") || text(0, "GIF89a");
    case "webp":
      return text(0, "RIFF") && text(8, "WEBP");
    case "webm":
      return bytes(0, [0x1a, 0x45, 0xdf, 0xa3]);
    case "avif":
    case "mp4":
      return text(4, "ftyp");
    case "mov":
      return ["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"].some((box) => text(4, box));
    default:
      return false;
  }
}

/** Where the server has no disk of its own: small files, held in memory and passed on to the storage that works. */
async function uploadWithoutDisk(req: Request, res: Response, name: string, type: string, declared: number) {
  const { ext, kind } = UPLOAD_TYPES[type];
  const tooLarge = () =>
    res.status(413).json({
      error: kind === "video" ? "This video is too large to upload here. Put it on YouTube or Vimeo and paste its link instead." : "This photo is too large. Export it as a JPG under 4 MB.",
    });
  if (declared > SERVER_FILE_MAX) return void tooLarge();
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > SERVER_FILE_MAX) return void tooLarge();
    chunks.push(chunk);
  }
  const data = Buffer.concat(chunks);
  if (!size) return void res.status(400).json({ error: "Empty upload" });
  if (!looksLike(data, ext)) return void res.status(415).json({ error: "That file's contents don't match its type. Re-export it as JPG, PNG, WebP, MP4 or WebM." });
  try {
    res.json({ url: await storeWithoutDisk(name, type, data), size, mime: type, kind });
  } catch (err) {
    console.error("Upload couldn't be stored:", err);
    res.status(503).json({ error: "The file reached the site but couldn't be stored. Wait a moment and press Retry." });
  }
}

/*
 * PUT /api/admin/upload — raw-body upload, streamed straight to disk so large
 * videos never sit in memory. Returns the public URL; the editor then records it.
 */
export async function handleUpload(req: Request, res: Response) {
  if (!await isAdmin(req)) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }
  const type = (req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  const info = UPLOAD_TYPES[type];
  if (!info) {
    res.status(415).json({ error: "Unsupported file type. Use JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV." });
    return;
  }
  const declared = Number(req.headers["content-length"] || 0);
  if (declared > MAX_UPLOAD_BYTES) {
    res.status(413).json({ error: `File is larger than ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB` });
    return;
  }
  const { used, cap } = await storageUsage();
  if (used + declared > cap) {
    res.status(507).json({ error: `Storage is full: ${Math.round(used / 1e6)} MB of ${Math.round(cap / 1e6)} MB used. Delete unused files or use a YouTube/Vimeo link.` });
    return;
  }

  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${info.ext}`;
  if (noDisk) return uploadWithoutDisk(req, res, name, type, declared);

  ensureDirs();
  const file = path.join(UPLOAD_DIR, name);

  let size = 0;
  let head = Buffer.alloc(0);
  let checked = false;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) return cb(new Error("too-large"));
      if (!checked) {
        head = Buffer.concat([head, chunk]).subarray(0, 16);
        if (head.length >= 16) {
          checked = true;
          if (!looksLike(head, info.ext)) return cb(new Error("wrong-type"));
        }
      }
      cb(null, chunk);
    },
  });

  try {
    await pipeline(req, limiter, fs.createWriteStream(file, { flags: "wx" }));
    if (!checked && size > 0 && !looksLike(head, info.ext)) throw new Error("wrong-type");
  } catch (err) {
    await fs.promises.rm(file, { force: true });
    const reason = err instanceof Error ? err.message : "";
    const [status, error] =
      reason === "too-large"
        ? [413, "File is too large"]
        : reason === "wrong-type"
          ? [415, "That file's contents don't match its type. Re-export it as JPG, PNG, WebP, MP4 or WebM."]
          : [400, "Upload interrupted"];
    res.status(status).json({ error });
    return;
  }
  if (size === 0) {
    await fs.promises.rm(file, { force: true });
    res.status(400).json({ error: "Empty upload" });
    return;
  }
  if (info.ext === "mp4" || info.ext === "mov") {
    await neutraliseVideoMetadata(file).catch((err) => console.warn("Couldn't clean video metadata:", err));
  }
  res.json({ url: `/media/${name}`, size, mime: type, kind: info.kind });
}
