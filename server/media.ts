import { all, get, run, transaction } from "./db";
import { cloudinaryAsset, isBlobUrl, listStoredMedia, removeMediaFile, uploadPathFromUrl, useBlob } from "./storage";
import type { Media, MediaKind, MediaSlot } from "@/lib/types";

export type { Media, MediaKind, MediaSlot };

interface MediaRow {
  id: number;
  project_id: number | null;
  slot: string;
  kind: string;
  src: string;
  poster: string;
  thumb: string;
  width: number;
  height: number;
  duration: number;
  mime: string;
  size: number;
  alt: string;
  caption: string;
  sort_order: number;
}

export function toMedia(r: MediaRow): Media {
  return {
    id: r.id,
    projectId: r.project_id,
    slot: r.slot as MediaSlot,
    kind: r.kind as MediaKind,
    src: r.src,
    poster: r.poster,
    thumb: r.thumb ?? "",
    width: r.width,
    height: r.height,
    duration: r.duration,
    mime: r.mime,
    size: r.size,
    alt: r.alt,
    caption: r.caption,
    sortOrder: r.sort_order,
  };
}

export async function getMedia(id: number | null | undefined): Promise<Media | null> {
  if (!id) return null;
  const row = await get<MediaRow>("SELECT * FROM media WHERE id = ? AND deleted_at IS NULL", id);
  return row ? toMedia(row) : null;
}

export async function listProjectMedia(projectId: number): Promise<Media[]> {
  const rows = await all<MediaRow>(
    "SELECT * FROM media WHERE project_id = ? AND deleted_at IS NULL ORDER BY CASE slot WHEN 'primary' THEN 0 ELSE 1 END, sort_order, id",
    projectId
  );
  return rows.map(toMedia);
}

export async function primaryMediaFor(projectIds: number[]): Promise<Map<number, Media>> {
  const out = new Map<number, Media>();
  if (!projectIds.length) return out;
  const placeholders = projectIds.map(() => "?").join(",");
  const rows = await all<MediaRow>(
    `SELECT * FROM media WHERE project_id IN (${placeholders}) AND deleted_at IS NULL
     ORDER BY CASE slot WHEN 'primary' THEN 0 ELSE 1 END, sort_order, id`,
    ...projectIds
  );
  for (const r of rows) {
    if (r.project_id != null && !out.has(r.project_id)) out.set(r.project_id, toMedia(r));
  }
  return out;
}

export interface NewMedia {
  projectId: number | null;
  slot: MediaSlot;
  kind: MediaKind;
  src: string;
  poster?: string;
  thumb?: string;
  width?: number;
  height?: number;
  duration?: number;
  mime?: string;
  size?: number;
  alt?: string;
  caption?: string;
}

export async function createMedia(m: NewMedia): Promise<Media> {
  return transaction(async () => {
    if (m.projectId != null && m.slot === "primary") {
      // Only one primary per project: demote the current one into the gallery.
      await run("UPDATE media SET slot = 'gallery' WHERE project_id = ? AND slot = 'primary' AND deleted_at IS NULL", m.projectId);
    }
    const next =
      m.projectId != null
        ? ((await get<{ n: number }>("SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM media WHERE project_id = ?", m.projectId))?.n ?? 0)
        : 0;
    const res = await run(
      `INSERT INTO media (project_id, slot, kind, src, poster, thumb, width, height, duration, mime, size, alt, caption, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      m.projectId,
      m.slot,
      m.kind,
      m.src,
      m.poster ?? "",
      m.thumb ?? "",
      Math.round(m.width ?? 0),
      Math.round(m.height ?? 0),
      m.duration ?? 0,
      m.mime ?? "",
      m.size ?? 0,
      m.alt ?? "",
      m.caption ?? "",
      next
    );
    return (await getMedia(res.lastInsertRowid))!;
  });
}

/* The mutators below return false when the media item doesn't exist (→ 404). */

export async function updateMediaText(id: number, alt: string, caption: string): Promise<boolean> {
  return (await run("UPDATE media SET alt = ?, caption = ? WHERE id = ?", alt, caption, id)).changes > 0;
}

export async function setPrimary(id: number): Promise<boolean> {
  const m = await getMedia(id);
  if (!m || m.projectId == null) return false;
  await transaction(async () => {
    await run("UPDATE media SET slot = 'gallery' WHERE project_id = ? AND slot = 'primary' AND deleted_at IS NULL", m.projectId);
    await run("UPDATE media SET slot = 'primary' WHERE id = ?", id);
  });
  return true;
}

async function writeGalleryOrder(ids: number[]) {
  for (const [k, id] of ids.entries()) await run("UPDATE media SET sort_order = ? WHERE id = ?", k, id);
}

export async function moveMedia(id: number, direction: -1 | 1): Promise<boolean> {
  const m = await getMedia(id);
  if (!m || m.projectId == null) return false;
  await transaction(async () => {
    const siblings = (await listProjectMedia(m.projectId!)).filter((x) => x.slot === "gallery");
    const i = siblings.findIndex((x) => x.id === id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
    await writeGalleryOrder(siblings.map((s) => s.id));
  });
  return true;
}

/** Drag-and-drop: the gallery in exactly this order. Unknown ids are ignored; missing ones keep their place at the end. */
export async function reorderGallery(projectId: number, ids: number[]): Promise<boolean> {
  return transaction(async () => {
    const gallery = (await listProjectMedia(projectId)).filter((x) => x.slot === "gallery");
    if (!gallery.length) return false;
    const known = new Set(gallery.map((g) => g.id));
    const ordered = [...new Set(ids.filter((id) => known.has(id)))];
    for (const g of gallery) if (!ordered.includes(g.id)) ordered.push(g.id);
    await writeGalleryOrder(ordered);
    return true;
  });
}

/* Deleting hides the item at once; its row and files go a day later (purgeDeletedMedia), so "Undo" works. */
export async function deleteMedia(id: number): Promise<boolean> {
  return (await run("UPDATE media SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL", Date.now(), id)).changes > 0;
}

/** Brings a deleted item back; a restored final work takes its place again. */
export async function restoreMedia(id: number): Promise<Media | null> {
  const ok = (await run("UPDATE media SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL", id)).changes > 0;
  const m = ok ? await getMedia(id) : null;
  if (m && m.projectId != null && m.slot === "primary") await setPrimary(m.id);
  return m;
}

/** A project's files deleted in the last day (still restorable). */
export async function listDeletedMedia(projectId: number): Promise<Media[]> {
  const rows = await all<MediaRow>(
    "SELECT * FROM media WHERE project_id = ? AND deleted_at IS NOT NULL AND deleted_at > ? ORDER BY deleted_at DESC",
    projectId,
    Date.now() - 24 * 3600_000
  );
  return rows.map(toMedia);
}

/** Removes media deleted more than `maxAgeMs` ago, and any files nothing else uses. */
export async function purgeDeletedMedia(maxAgeMs = 24 * 3600_000): Promise<number> {
  const rows = await all<{ src: string; poster: string; thumb: string; id: number }>(
    "SELECT src, poster, thumb, id FROM media WHERE deleted_at IS NOT NULL AND deleted_at < ?",
    Date.now() - maxAgeMs
  );
  for (const r of rows) {
    // Items whose files live in Vercel Blob keep their row (hidden), so the original link is never lost.
    if ([r.src, r.poster, r.thumb].some(isBlobUrl)) continue;
    await run("DELETE FROM media WHERE id = ?", r.id);
    await removeFilesIfUnused([r.src, r.poster, r.thumb]);
  }
  return rows.length;
}

const isOurs = (url: string) => !!uploadPathFromUrl(url) || isBlobUrl(url) || !!cloudinaryAsset(url);
const inUse = async (url: string) => !!(await get("SELECT 1 FROM media WHERE src = ? OR poster = ? OR thumb = ? LIMIT 1", url, url, url));

/*
 * Uploads are stored before the editor attaches them, so a closed tab or failed
 * attach can leave a file nothing points at. Anything unreferenced and older
 * than a day is removed (by the maintenance job).
 */
export async function sweepOrphanUploads(maxAgeMs = 24 * 3600_000): Promise<number> {
  // Files in Vercel Blob are never deleted automatically (see removeMediaFile), so there's nothing to look for.
  if (useBlob) return 0;
  let removed = 0;
  const cutoff = Date.now() - maxAgeMs;
  for (const f of await listStoredMedia()) {
    if (f.uploadedAt > cutoff || (await inUse(f.url))) continue;
    await removeMediaFile(f.url);
    removed++;
  }
  return removed;
}

export async function removeFilesIfUnused(urls: string[]) {
  for (const url of urls) {
    if (!url || !isOurs(url) || (await inUse(url))) continue;
    await removeMediaFile(url);
  }
}

/* ---------- Embeds (YouTube / Vimeo) ---------- */

export interface ParsedEmbed {
  /** Set for a link straight to a video file; otherwise it's a YouTube or Vimeo player. */
  kind?: "video";
  mime?: string;
  src: string;
  poster: string;
  width: number;
  height: number;
  title?: string;
  duration?: number;
  /** Set when the video service says it can't be shown here. */
  warning?: string;
}

/*
 * YouTube's standard thumbnail is 4:3, so films get black bars and vertical videos shrink to a strip.
 * Vertical videos also have one in their own shape ("oardefault"), and most others a sharp 16:9 one.
 * Returns null when neither exists (or YouTube can't be reached); the standard one always does.
 */
export async function youtubeStill(id: string): Promise<{ poster: string; vertical: boolean } | null> {
  const still = async (name: string) => {
    const url = `https://i.ytimg.com/vi/${id}/${name}.jpg`;
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(4000) }).catch(() => null);
    return res?.ok ? url : null;
  };
  const [own, wide] = await Promise.all([still("oardefault"), still("maxresdefault")]);
  if (own) return { poster: own, vertical: true };
  return wide ? { poster: wide, vertical: false } : null;
}

/** An embed with its best thumbnail and, for vertical YouTube videos pasted as an ordinary link, its real shape. */
export async function resolveEmbed(input: string): Promise<ParsedEmbed | null> {
  const parsed = parseEmbedUrl(input);
  if (!parsed) return null;
  const id = parsed.src.match(YT_EMBED)?.[1];
  const [best, about] = await Promise.all([id ? youtubeStill(id) : null, embedDetails(parsed.src)]);
  if (!best) return { ...parsed, ...about };
  return { ...parsed, ...about, poster: best.poster, ...(best.vertical && { width: 1080, height: 1920 }) };
}

/** Title (and, from Vimeo, the still, shape and length) as the video service publishes them. Empty if it can't be reached. */
async function embedDetails(src: string): Promise<Partial<ParsedEmbed>> {
  const yt = src.match(YT_EMBED)?.[1];
  const vimeo = src.match(/^https:\/\/player\.vimeo\.com\/video\/(\d+)$/)?.[1];
  const url = yt
    ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${yt}`)}`
    : `https://vimeo.com/api/oembed.json?width=1280&url=${encodeURIComponent(`https://vimeo.com/${vimeo}`)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if ([400, 401, 403, 404].includes(res.status)) {
      return { warning: "This video may be private, removed, or not allowed on other websites. Check it plays before you share it." };
    }
    if (!res.ok) return {};
    const d = (await res.json()) as Record<string, unknown>;
    const title = typeof d.title === "string" ? d.title.replace(/\s+/g, " ").trim().slice(0, 140) : undefined;
    if (yt) return { title };
    const poster = typeof d.thumbnail_url === "string" && d.thumbnail_url.startsWith("https://i.vimeocdn.com/") ? d.thumbnail_url : "";
    const [width, height, duration] = [d.width, d.height, d.duration].map((n) => (typeof n === "number" && n > 0 ? Math.round(n) : 0));
    return { title, poster, duration, ...(width && height && { width, height }) };
  } catch {
    return {};
  }
}

const YT_EMBED = /^https:\/\/www\.youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]+)$/;

/** Gives YouTube links added before resolveEmbed() the same treatment. A shape picked by hand is kept. */
export async function upgradeEmbedStills(): Promise<number> {
  const rows = await all<{ id: number; src: string; width: number; height: number }>(
    "SELECT id, src, width, height FROM media WHERE kind = 'embed' AND poster LIKE 'https://i.ytimg.com/%/hqdefault.jpg' AND deleted_at IS NULL LIMIT 50"
  );
  const changed = await Promise.all(
    rows.map(async (r) => {
      const id = r.src.match(YT_EMBED)?.[1];
      const best = id ? await youtubeStill(id) : null;
      if (!best) return 0;
      const assumed = r.width === 1920 && r.height === 1080;
      const [w, h] = best.vertical && assumed ? [1080, 1920] : [r.width, r.height];
      return (await run("UPDATE media SET poster = ?, width = ?, height = ? WHERE id = ?", best.poster, w, h, r.id)).changes;
    })
  );
  return changed.reduce((n, c) => n + c, 0);
}

export function parseEmbedUrl(input: string): ParsedEmbed | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "");
  let yt: string | null = null;
  let vertical = false;
  if (host === "youtu.be") yt = url.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") yt = url.searchParams.get("v");
    else {
      const m = url.pathname.match(/^\/(shorts|embed|live)\/([^/?#]+)/);
      if (m) {
        yt = m[2];
        vertical = m[1] === "shorts";
      }
    }
  }
  if (yt && /^[A-Za-z0-9_-]{6,20}$/.test(yt)) {
    return {
      src: `https://www.youtube-nocookie.com/embed/${yt}`,
      poster: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`,
      width: vertical ? 1080 : 1920,
      height: vertical ? 1920 : 1080,
    };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = url.pathname.match(/(\d{6,12})/);
    if (m) return { src: `https://player.vimeo.com/video/${m[1]}`, poster: "", width: 1920, height: 1080 };
  }
  return null;
}
