import { all, get, run, transaction } from "./db";
import type { CategorySlug } from "@/lib/categories";
import type { Media, Project, ProjectWithMedia } from "@/lib/types";
import { listProjectMedia, primaryMediaFor, removeFilesIfUnused } from "./media";

export type { Project, ProjectWithMedia };

interface ProjectRow {
  id: number;
  slug: string;
  category: string;
  title: string;
  type: string;
  summary: string;
  client: string;
  year: string;
  role: string;
  software: string;
  details: string;
  link: string;
  featured: number;
  published: number;
  collab: number;
  is_sample: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toProject(r: ProjectRow, cover: Media | null): Project {
  return {
    id: r.id,
    slug: r.slug,
    category: r.category as CategorySlug,
    title: r.title,
    type: r.type,
    summary: r.summary,
    client: r.client,
    year: r.year,
    role: r.role,
    software: parseJson<string[]>(r.software, []),
    details: parseJson<Record<string, string>>(r.details, {}),
    link: r.link,
    featured: !!r.featured,
    published: !!r.published,
    collab: !!r.collab,
    isSample: !!r.is_sample,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    cover,
  };
}

async function hydrate(rows: ProjectRow[]): Promise<Project[]> {
  const covers = await primaryMediaFor(rows.map((r) => r.id));
  return rows.map((r) => toProject(r, covers.get(r.id) ?? null));
}

export interface ListOptions {
  category?: CategorySlug;
  publishedOnly?: boolean;
  featured?: boolean;
  collab?: boolean;
  limit?: number;
}

export async function listProjects(opts: ListOptions = {}): Promise<Project[]> {
  // Deleted projects wait in the trash (for Undo) and are invisible everywhere else.
  const where: string[] = ["deleted_at IS NULL"];
  const args: (string | number)[] = [];
  if (opts.category) {
    where.push("category = ?");
    args.push(opts.category);
  }
  if (opts.publishedOnly) where.push("published = 1");
  if (opts.featured) where.push("featured = 1");
  if (opts.collab) where.push("collab = 1");
  const sql =
    `SELECT * FROM projects WHERE ${where.join(" AND ")} ORDER BY sort_order ASC, id DESC` +
    (opts.limit ? ` LIMIT ${Math.max(1, Math.floor(opts.limit))}` : "");
  return hydrate(await all<ProjectRow>(sql, ...args));
}

export async function getProject(id: number): Promise<ProjectWithMedia | null> {
  const row = await get<ProjectRow>("SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL", id);
  return row ? withMedia(row) : null;
}

export async function getProjectBySlug(slug: string): Promise<ProjectWithMedia | null> {
  const row = await get<ProjectRow>("SELECT * FROM projects WHERE slug = ? AND deleted_at IS NULL", slug);
  return row ? withMedia(row) : null;
}

async function withMedia(row: ProjectRow): Promise<ProjectWithMedia> {
  const media = await listProjectMedia(row.id);
  const cover = media.find((m) => m.slot === "primary") ?? media[0] ?? null;
  return { ...toProject(row, cover), media };
}

/** Published projects per discipline. Collaboration pieces live only in the Experience section, so they're not counted. */
export async function countByCategory(publishedOnly = true): Promise<Record<string, number>> {
  const rows = await all<{ category: string; n: number }>(
    `SELECT category, COUNT(*) AS n FROM projects WHERE deleted_at IS NULL AND collab = 0${publishedOnly ? " AND published = 1" : ""} GROUP BY category`
  );
  return Object.fromEntries(rows.map((r) => [r.category, r.n]));
}

/**
 * Previous / next published project (wrapping), so every project has somewhere to go next.
 * Collaboration pieces only lead to each other, and other work never leads into them.
 */
export async function neighbours(project: Project): Promise<{ prev: Project | null; next: Project | null }> {
  const list = (await listProjects({ publishedOnly: true })).filter((p) => p.collab === project.collab);
  const i = list.findIndex((p) => p.id === project.id);
  if (i < 0 || list.length < 2) return { prev: null, next: null };
  return {
    prev: list[(i - 1 + list.length) % list.length],
    next: list[(i + 1) % list.length],
  };
}

export function slugify(input: string): string {
  return (
    input
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "project"
  );
}

export async function uniqueSlug(base: string, exceptId?: number): Promise<string> {
  let slug = slugify(base);
  let n = 2;
  while (await get("SELECT 1 FROM projects WHERE slug = ? AND id != ?", slug, exceptId ?? -1)) slug = `${slugify(base)}-${n++}`;
  return slug;
}

export interface ProjectInput {
  slug: string;
  category: CategorySlug;
  title: string;
  type: string;
  summary: string;
  client: string;
  year: string;
  role: string;
  software: string[];
  details: Record<string, string>;
  link: string;
  featured: boolean;
  published: boolean;
  collab: boolean;
  sortOrder: number;
}

export async function createProject(input: ProjectInput): Promise<number> {
  const res = await run(
    `INSERT INTO projects (slug, category, title, type, summary, client, year, role, software, details, link,
                           featured, published, collab, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ...projectArgs(input)
  );
  return res.lastInsertRowid;
}

export async function updateProject(id: number, input: ProjectInput) {
  await run(
    `UPDATE projects SET slug = ?, category = ?, title = ?, type = ?, summary = ?, client = ?, year = ?, role = ?,
            software = ?, details = ?, link = ?, featured = ?, published = ?, collab = ?, sort_order = ?,
            is_sample = 0, updated_at = datetime('now')
     WHERE id = ?`,
    ...projectArgs(input),
    id
  );
}

function projectArgs(p: ProjectInput): (string | number)[] {
  return [
    p.slug,
    p.category,
    p.title,
    p.type,
    p.summary,
    p.client,
    p.year,
    p.role,
    JSON.stringify(p.software),
    JSON.stringify(p.details),
    p.link,
    p.featured ? 1 : 0,
    p.published ? 1 : 0,
    p.collab ? 1 : 0,
    p.sortOrder,
  ];
}

export async function setProjectFlag(id: number, flag: "featured" | "published" | "collab", value: boolean): Promise<boolean> {
  return (await run(`UPDATE projects SET ${flag} = ?, updated_at = datetime('now') WHERE id = ?`, value ? 1 : 0, id)).changes > 0;
}

/** A project can only go live once it has something to show. */
export async function hasPrimaryMedia(id: number): Promise<boolean> {
  return !!(await get("SELECT 1 FROM media WHERE project_id = ? AND deleted_at IS NULL LIMIT 1", id));
}

/** Saves the whole list order at once (drag-and-drop in the admin). */
export async function reorderProjects(ids: number[]): Promise<void> {
  await transaction(async () => {
    const current = (await listProjects()).map((p) => p.id);
    const known = new Set(current);
    const ordered = [...new Set(ids.filter((id) => known.has(id)))];
    for (const id of current) if (!ordered.includes(id)) ordered.push(id);
    for (const [k, id] of ordered.entries()) await run("UPDATE projects SET sort_order = ? WHERE id = ?", k, id);
  });
}

export async function nextSortOrder(): Promise<number> {
  return (await get<{ n: number }>("SELECT COALESCE(MIN(sort_order), 1) - 1 AS n FROM projects"))?.n ?? 0;
}

/* Deleting moves a project to the trash, so "Undo" can bring it back; it's purged for good after 30 days. */
export async function deleteProject(id: number): Promise<boolean> {
  // Published state is left alone (the trash is hidden everywhere), so Undo restores it exactly as it was.
  return (await run("UPDATE projects SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL", Date.now(), id)).changes > 0;
}

/** Restores from the trash exactly as it was. */
export async function restoreProject(id: number): Promise<boolean> {
  return (await run("UPDATE projects SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL", id)).changes > 0;
}

/** Removes the project, its media rows and files for good ("Delete forever" in the trash, and the 30-day purge). */
export async function purgeProject(id: number) {
  const media = await all<{ src: string; poster: string; thumb: string }>("SELECT src, poster, thumb FROM media WHERE project_id = ?", id);
  // Media rows go explicitly (a hosted database may not enforce ON DELETE CASCADE on every connection).
  const removed = await transaction(async () => {
    await run("DELETE FROM media WHERE project_id = ?", id);
    return (await run("DELETE FROM projects WHERE id = ?", id)).changes > 0;
  });
  if (removed) await removeFilesIfUnused(media.flatMap((m) => [m.src, m.poster, m.thumb]));
}

/** Empties trash older than `maxAgeMs` (run by the maintenance job). */
export async function purgeDeletedProjects(maxAgeMs = 30 * 24 * 3600_000): Promise<number> {
  // Projects with files in Vercel Blob stay in the trash, so their original links are never lost.
  const rows = await all<{ id: number }>(
    `SELECT id FROM projects WHERE deleted_at IS NOT NULL AND deleted_at < ?
       AND NOT EXISTS (SELECT 1 FROM media WHERE project_id = projects.id AND (src LIKE '%.blob.vercel-storage.com/%' OR poster LIKE '%.blob.vercel-storage.com/%' OR thumb LIKE '%.blob.vercel-storage.com/%'))`,
    Date.now() - maxAgeMs
  );
  for (const r of rows) await purgeProject(r.id);
  return rows.length;
}

/** Moves every sample to the trash (so it can be undone) and returns their ids. */
export async function deleteSampleProjects(): Promise<number[]> {
  const ids = (await all<{ id: number }>("SELECT id FROM projects WHERE is_sample = 1 AND deleted_at IS NULL")).map((r) => r.id);
  await transaction(async () => {
    for (const id of ids) await deleteProject(id);
  });
  return ids;
}

/** Projects in the trash, newest deletion first. */
export async function listDeletedProjects(): Promise<(Project & { deletedAt: number })[]> {
  const rows = await all<ProjectRow & { deleted_at: number }>("SELECT * FROM projects WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC");
  const projects = await hydrate(rows);
  return projects.map((p, i) => ({ ...p, deletedAt: rows[i].deleted_at }));
}

/** Any edit — details, media or switches — turns a sample into the owner's own project. */
export async function markOwned(id: number) {
  await run("UPDATE projects SET is_sample = 0 WHERE id = ? AND is_sample = 1", id);
}

export async function countSamples(): Promise<number> {
  return (await get<{ n: number }>("SELECT COUNT(*) AS n FROM projects WHERE is_sample = 1 AND deleted_at IS NULL"))?.n ?? 0;
}
