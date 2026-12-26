import fs from "node:fs";
import path from "node:path";
import { Router, type Request } from "express";
import { CATEGORIES, getCategory, isCategory } from "@/lib/categories";
import { projectHref } from "@/lib/cards";
import { DEFAULT_CONTENT } from "@/lib/content-defaults";
import { SECTION_MEDIA_TARGETS, SOCIAL_PLATFORMS, type SiteContent, type SiteCopy, type Social } from "@/lib/content-types";
import { socialUrlFrom } from "@/lib/format";
import { CLOUDINARY_MAX } from "@/lib/cloudinary";
import type {
  AdminContentPayload,
  AdminMe,
  DashboardPayload,
  EditorPayload,
  MediaHealthPayload,
  EnquiriesPayload,
  FormResult,
  SettingsPayload,
  StoragePayload,
  VideoInfo,
} from "@/lib/payloads";
import { ENQUIRY_STATUSES, type EnquiryStatus, type Media, type UploadedMedia } from "@/lib/types";
import {
  adminConfigured,
  adminUsername,
  checkCredentials,
  createSession,
  destroySession,
  listSessions,
  requireAdmin,
  revokeSession,
  revokeOtherSessions,
  setAdminPassword,
} from "./auth";
import { contentHistory, getContent, isSectionTarget, revertContent, saveContent, setTargetMediaId, targetMediaId } from "./content";
import {
  deleteEnquiry,
  enquiryCounts,
  getEnquiry,
  failedEmailEnquiries,
  listDeletedEnquiries,
  listEnquiries,
  purgeEnquiry,
  restoreEnquiry,
  setEnquiriesStatus,
  setEnquiryNotes,
  setEnquiryStatus,
} from "./enquiries";
import { streamBackup } from "./backup";
import { buildSitePayload, projectPayloadFor } from "./site";
import { all, getMeta, transaction } from "./db";
import { LinkError, openLink, resolveVideo, type Opened } from "./links";
import { mailProvider, mailRecipient, mailSource, saveMailConfig, sendTestEmail, storedMailConfig } from "./mail";
import {
  createMedia,
  deleteMedia,
  getMedia,
  moveMedia,
  listDeletedMedia,
  reorderGallery,
  type ParsedEmbed,
  restoreMedia,
  setPrimary,
  updateMediaText,
} from "./media";
import {
  countSamples,
  createProject,
  deleteProject,
  deleteSampleProjects,
  getProject,
  hasPrimaryMedia,
  listDeletedProjects,
  listProjects,
  markOwned,
  purgeProject,
  nextSortOrder,
  reorderProjects,
  restoreProject,
  setProjectFlag,
  uniqueSlug,
  updateProject,
  type ProjectInput,
} from "./projects";
import { clearRateLimit, clientInfo, peekRateLimit, rateLimit } from "./security";
import { looksLike } from "./media-routes";
import {
  cloudinaryAsset,
  cloudinaryUploadForm,
  DATA_DIR,
  isBlobUrl,
  MAX_UPLOAD_BYTES,
  mediaExists,
  MIME_BY_EXT,
  uploadPlan,
  readMediaHead,
  storageUsage,
  UPLOAD_DIR,
  UPLOAD_TYPES,
  uploadPathFromUrl,
  useCloudinary,
} from "./storage";

export const adminApi = Router();

/* ---------- Request helpers ---------- */

type Body = Record<string, unknown>;
const body = (req: Request): Body => (req.body && typeof req.body === "object" ? (req.body as Body) : {});
const str = (b: Body, key: string, max = 2000) => (b[key] == null ? "" : String(b[key]).trim().slice(0, max));
const int = (b: Body, key: string) => {
  const n = Number(b[key]);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
};
const idParam = (req: Request) => Number(req.params.id) || 0;
const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/* ---------- Auth (the only routes reachable without a session) ---------- */

adminApi.post("/login", async (req, res) => {
  const b = body(req);
  if (!await adminConfigured()) {
    res.status(503).json({ error: "Admin is not set up. Add ADMIN_PASSWORD to your environment and restart." });
    return;
  }
  const { ip, userAgent } = clientInfo(req);
  const perIp = await rateLimit(`login:${ip}`, 6, 15 * 60_000);
  if (!perIp.ok) {
    res.status(429).json({ error: `Too many attempts. Try again in ${Math.ceil(perIp.retryAfterSec / 60)} minutes.` });
    return;
  }
  // Repeated failures against the account slow every attempt down (up to 8 s)
  // instead of locking it, so an attacker can't lock the real owner out.
  const username = str(b, "username", 200).toLowerCase();
  const failKey = `loginfail:${username}`;
  const priorFails = await peekRateLimit(failKey);
  if (priorFails > 3) await new Promise((r) => setTimeout(r, Math.min(8000, 250 * 2 ** (priorFails - 3))));
  if (!await checkCredentials(str(b, "username", 200), String(b.password ?? "").slice(0, 500))) {
    await rateLimit(failKey, Number.MAX_SAFE_INTEGER, 60 * 60_000);
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 300));
    res.status(401).json({ error: "That username and password don't match." });
    return;
  }
  await clearRateLimit(`login:${ip}`);
  await clearRateLimit(failKey);
  await createSession(res, ip, userAgent);
  res.json({ ok: true });
});

adminApi.post("/logout", async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
});

adminApi.get("/configured", async (_req, res) => {
  res.json({ configured: await adminConfigured() });
});

/* Everything below requires a signed-in admin. */
adminApi.use(requireAdmin);
adminApi.use(async (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

adminApi.get("/me", async (_req, res) => {
  const me: AdminMe = {
    ok: true,
    name: (await getContent()).profile.name,
    newEnquiries: (await enquiryCounts()).new,
    maxUploadMb: Math.round(MAX_UPLOAD_BYTES / 1048576),
    ...(await uploadPlan()),
  };
  res.json(me);
});

/* ---------- Dashboard ---------- */

adminApi.get("/dashboard", async (_req, res) => {
  const content = await getContent();
  const projects = await listProjects();
  const samples = await countSamples();
  const payload: DashboardPayload = {
    name: content.profile.name,
    published: projects.filter((p) => p.published).length,
    total: projects.length,
    collab: projects.filter((p) => p.collab).length,
    counts: await enquiryCounts(),
    recent: (await listEnquiries()).slice(0, 5),
    failedEmails: (await failedEmailEnquiries(24 * 7)).length,
    samples,
    checklist: [
      { done: !!content.contact.email, label: "Add your Gmail address", href: "/admin/content#contact" },
      { done: !!content.contact.phone || !!content.contact.whatsapp, label: "Add your phone / WhatsApp number", href: "/admin/content#contact" },
      { done: content.contact.socials.some((x) => x.url), label: "Link your social profiles", href: "/admin/content#contact" },
      { done: !!content.profile.portraitId, label: "Upload your portrait for the hero", href: "/admin/content#profile" },
      { done: !!await mailProvider(), label: "Connect email so enquiries reach your inbox", href: "/admin/settings#email" },
      { done: samples === 0, label: "Replace the sample projects with your own work", href: "/admin/projects" },
      { done: !!await getMeta("admin_password_hash"), label: "Change the admin password", href: "/admin/settings#password" },
      // Without its own secret, the site keys its signatures and the saved email password from a value stored in the database.
      ...(process.env.NODE_ENV === "production" ? [{ done: !!process.env.SESSION_SECRET, label: "Ask your host to set SESSION_SECRET (see README)", href: "/admin/settings" }] : []),
    ],
  };
  res.json(payload);
});

adminApi.get("/storage", async (_req, res) => {
  const [usage, plan] = await Promise.all([storageUsage(), uploadPlan()]);
  res.json({ ...usage, ...plan } satisfies StoragePayload);
});

/* Signed fields for the browser to upload one file straight to Cloudinary: videos, and photos while Blob is blocked. */
adminApi.post("/cloudinary-upload", async (req, res) => {
  if (!useCloudinary) return void res.status(404).json({ error: "Cloud uploads aren't set up." });
  const b = body(req);
  const type = str(b, "contentType", 100).toLowerCase();
  const size = int(b, "size");
  const info = UPLOAD_TYPES[type];
  if (!info) return void res.status(415).json({ error: "Unsupported file type. Use JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV." });
  if (size <= 0) return void res.status(400).json({ error: "Empty file." });
  // Cloudinary's free plan takes photos up to 10 MB and videos up to 100 MB each.
  if (info.kind === "image" && size > CLOUDINARY_MAX.photo) {
    return void res.status(413).json({ error: "Photo is larger than 10 MB. Export a smaller JPG." });
  }
  if (info.kind === "video" && size > CLOUDINARY_MAX.video) {
    return void res.status(413).json({ error: "Video is larger than 100 MB. Export a shorter or 1080p version, or use a YouTube/Vimeo link." });
  }
  const { used, cap } = await storageUsage();
  if (used + size > cap) {
    return void res.status(507).json({ error: `Not enough storage: ${Math.round(used / 1e6)} of ${Math.round(cap / 1e6)} MB used.` });
  }
  res.json(cloudinaryUploadForm(info.kind));
});

/* ---------- Files that can't be loaded ---------- */

async function reachable(url: string): Promise<boolean> {
  // Anything not under /media/ (e.g. the bundled /samples/) ships with the site itself.
  if (!/^https?:\/\//.test(url)) return uploadPathFromUrl(url) ? mediaExists(url) : true;
  try {
    return (await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000) })).ok;
  } catch {
    return false;
  }
}

/* Every photo and video on the site whose file doesn't load (e.g. storage blocked or the file deleted), and where to replace it. */
adminApi.get("/media-health", async (_req, res) => {
  const c = await getContent();
  const rows = await all<{ id: number; project_id: number | null; kind: string; src: string; title: string | null }>(
    `SELECT m.id, m.project_id, m.kind, m.src, p.title FROM media m
     LEFT JOIN projects p ON p.id = m.project_id AND p.deleted_at IS NULL
     WHERE m.deleted_at IS NULL AND m.kind != 'embed'`
  );
  const sections = new Map<number, { label: string; href: string }>();
  const section = (id: number | null | undefined, label: string, href: string) => id && sections.set(id, { label, href });
  section(c.profile.portraitId, "Hero photo", "/admin/content#profile");
  section(c.showreel.mediaId, "Showreel", "/admin/content#showreel");
  for (const d of c.services.disciplines) section(d.mediaId, `${d.title} tile`, "/admin/content#services");
  section(c.experience.mediaId, "Gym logo", "/admin/content#experience");
  section(c.experience.letterId, "Proof-of-work letter", "/admin/content#experience");
  section(c.experience.certificateId, "Gym certificate", "/admin/content#experience");
  section(c.about.portraitId, "About photo", "/admin/content#about");
  section(c.contact.mediaId, "Contact image", "/admin/content#contact");

  const places = rows.flatMap((r) => {
    if (r.project_id != null) return r.title ? [{ r, label: r.title, href: `/admin/projects/${r.project_id}` }] : [];
    const place = sections.get(r.id);
    return place ? [{ r, ...place }] : [];
  });
  const missing: MediaHealthPayload["missing"] = [];
  const queue = [...places];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        if (!(await reachable(p.r.src))) missing.push({ id: p.r.id, kind: p.r.kind, label: p.label, href: p.href });
      }
    })
  );
  missing.sort((a, b) => a.label.localeCompare(b.label));
  res.json({ checked: places.length, missing } satisfies MediaHealthPayload);
});

/* ---------- Projects ---------- */

adminApi.get("/projects", async (req, res) => {
  if (req.query.trash) return void res.json(await listDeletedProjects());
  const category = String(req.query.category ?? "");
  res.json(await listProjects({ category: isCategory(category) ? category : undefined }));
});

adminApi.get("/projects/:id", async (req, res) => {
  const p = await getProject(idParam(req));
  if (!p) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  res.json({ ...p, deletedMedia: await listDeletedMedia(p.id) });
});

async function readProject(b: Body, id: number): Promise<{ input?: ProjectInput; errors?: Record<string, string> }> {
  const category = str(b, "category", 40);
  const errors: Record<string, string> = {};
  const title = str(b, "title", 140);
  if (!title) errors.title = "Give the project a title.";
  if (!isCategory(category)) errors.category = "Choose a category.";
  const year = str(b, "year", 20);
  if (year && !/^\d{4}(\s*[–-]\s*\d{2,4})?$/.test(year)) errors.year = "Use a year like 2025 or 2024–25.";
  const link = cleanUrl(str(b, "link", 300));
  if (link === null) errors.link = "Not a valid web address.";
  if (Object.keys(errors).length) return { errors };

  const def = getCategory(category)!;
  const details: Record<string, string> = {};
  for (const f of def.fields) {
    const v = str(b, `d_${f.key}`, 4000);
    if (v) details[f.key] = v;
  }
  return {
    input: {
      slug: await uniqueSlug(str(b, "slug", 80) || title, id || undefined),
      category: def.slug,
      title,
      type: str(b, "type", 120),
      summary: str(b, "summary", 400),
      client: str(b, "client", 120),
      year,
      role: str(b, "role", 200),
      software: str(b, "software", 400)
        .split(/[,\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 12),
      details,
      link: link ?? "",
      featured: b.featured === "on",
      published: b.published === "on",
      collab: b.collab === "on",
      // The order is changed only from the projects list, so an editor left open can't undo a reorder.
      sortOrder: id ? ((await getProject(id))?.sortOrder ?? 0) : await nextSortOrder(),
    },
  };
}

/** Runs an async yes/no action for each id in one transaction; returns how many said yes. */
const countWhere = (ids: number[], fn: (id: number) => Promise<boolean>) =>
  transaction(async () => {
    let n = 0;
    for (const id of ids) if (await fn(id)) n++;
    return n;
  });

const NEEDS_MEDIA = "Add the final work (an upload or a video link) before publishing.";
const notFound = (res: import("express").Response, what = "That item") =>
  res.status(404).json({ ok: false, error: `${what} no longer exists.`, message: `${what} no longer exists.` });

adminApi.post("/projects", async (req, res) => {
  const { input, errors } = await readProject(body(req), 0);
  if (!input) {
    res.status(400).json({ errors, message: "Please fix the highlighted fields." } satisfies FormResult);
    return;
  }
  // A new project has no media yet, so it always starts as a draft.
  res.json({ ok: true, id: await createProject({ ...input, published: false }) } satisfies FormResult);
});

adminApi.put("/projects/:id", async (req, res) => {
  const id = idParam(req);
  if (!await getProject(id)) {
    res.status(404).json({ message: "This project no longer exists." } satisfies FormResult);
    return;
  }
  const { input, errors } = await readProject(body(req), id);
  if (!input) {
    res.status(400).json({ errors, message: "Please fix the highlighted fields." } satisfies FormResult);
    return;
  }
  if (input.published && !await hasPrimaryMedia(id)) {
    res.status(400).json({ errors: { published: NEEDS_MEDIA }, message: NEEDS_MEDIA } satisfies FormResult);
    return;
  }
  await updateProject(id, input);
  res.json({ ok: true, message: input.published ? "Saved — live on the site." : "Saved as a draft." } satisfies FormResult);
});

adminApi.delete("/projects/:id", async (req, res) => {
  const id = idParam(req);
  if (req.query.forever) {
    // Only from the trash: removes the project and its files for good.
    if (!(await listDeletedProjects()).some((p) => p.id === id)) return void notFound(res, "That project in the trash");
    await purgeProject(id);
    return void res.json({ ok: true });
  }
  if (!await deleteProject(id)) return void notFound(res, "This project");
  res.json({ ok: true });
});

adminApi.post("/projects/:id/restore", async (req, res) => {
  if (!await restoreProject(idParam(req))) return void notFound(res, "This project");
  res.json({ ok: true });
});

adminApi.post("/projects/restore", async (req, res) => {
  const b = body(req);
  const ids = Array.isArray(b.ids) ? (b.ids as unknown[]).map(Number).filter(Number.isInteger).slice(0, 500) : [];
  res.json({ ok: true, changed: await countWhere(ids, restoreProject) });
});

/* Anything that changes a sample's media or switches makes it the owner's project (so "Remove samples" leaves it alone). */
adminApi.use(["/projects/:id/media", "/projects/:id/embed", "/projects/:id/flag", "/projects/:id/gallery-order"], async (req, _res, next) => {
  if (req.method === "POST") await markOwned(Number(req.params.id) || 0);
  next();
});
adminApi.use("/media/:id", async (req, _res, next) => {
  if (req.method !== "GET") {
    const m = await getMedia(Number(req.params.id) || 0);
    if (m?.projectId != null) await markOwned(m.projectId);
  }
  next();
});

adminApi.post("/projects/order", async (req, res) => {
  const ids = Array.isArray(body(req).ids) ? (body(req).ids as unknown[]).map(Number).filter(Number.isInteger) : [];
  if (!ids.length) {
    res.status(400).json({ error: "Nothing to reorder." });
    return;
  }
  await reorderProjects(ids.slice(0, 1000));
  res.json({ ok: true });
});

adminApi.post("/projects/:id/flag", async (req, res) => {
  const b = body(req);
  const id = idParam(req);
  const flag = str(b, "flag", 20);
  if (flag !== "featured" && flag !== "published" && flag !== "collab") {
    res.status(400).json({ error: "Unknown flag." });
    return;
  }
  const value = b.value === true || b.value === "1";
  if (flag === "published" && value && !await hasPrimaryMedia(id)) {
    res.status(400).json({ error: NEEDS_MEDIA });
    return;
  }
  if (!await setProjectFlag(id, flag, value)) return void notFound(res, "This project");
  res.json({ ok: true });
});

adminApi.post("/projects/:id/gallery-order", async (req, res) => {
  const ids = Array.isArray(body(req).ids) ? (body(req).ids as unknown[]).map(Number).filter(Number.isInteger) : [];
  if (!await reorderGallery(idParam(req), ids.slice(0, 500))) return void notFound(res, "This gallery");
  res.json({ ok: true });
});

/* ---------- Media ---------- */

function readUpload(b: Body): UploadedMedia {
  // Kind and type come from the stored file itself (named by the upload route), not from the request.
  const src = str(b, "src", 300);
  const ext = src.split(".").pop() ?? "";
  const mime = MIME_BY_EXT[ext] ?? "";
  return {
    kind: mime.startsWith("video/") ? "video" : "image",
    src,
    mime,
    poster: str(b, "poster", 300),
    thumb: str(b, "thumb", 300),
    width: Number(b.width) || 0,
    height: Number(b.height) || 0,
    duration: Number(b.duration) || 0,
    size: Number(b.size) || 0,
    alt: str(b, "alt", 300),
  };
}

async function validUpload(m: UploadedMedia): Promise<string | null> {
  if (!(await mediaExists(m.src))) return "Uploaded file not found.";
  // Disk uploads are checked as they stream in; Blob uploads go straight to storage, so check them here.
  if (isBlobUrl(m.src) && !looksLike(await readMediaHead(m.src), m.src.split(".").pop()!.toLowerCase())) {
    return "That file doesn't look like the type it claims to be.";
  }
  const original = cloudinaryAsset(m.src)?.publicId;
  for (const still of [m.poster, m.thumb]) {
    // Cloudinary makes these from the file itself, which was just found.
    if (!still || (original && cloudinaryAsset(still)?.publicId === original)) continue;
    if (!(await mediaExists(still))) return "Preview image not found.";
  }
  const dims = [m.width, m.height].every((n) => Number.isFinite(n) && n >= 0 && n <= 30000);
  if (!dims || !Number.isFinite(m.duration) || m.duration < 0) return "Invalid media dimensions.";
  return null;
}

/** A linked video as a media record. The shape can be picked by hand; a video file's own size is read by the browser. */
function linkedVideo(video: ParsedEmbed, b: Body) {
  const measured = (key: string) => Math.min(30000, Math.max(0, Number(b[key]) || 0));
  const [width, height] = EMBED_SHAPES[str(b, "shape", 20)] ?? (video.kind ? [measured("width"), measured("height")] : [video.width, video.height]);
  return { kind: video.kind ?? ("embed" as const), mime: video.mime, src: video.src, poster: video.poster, width, height, duration: video.kind ? measured("duration") : video.duration };
}

const EMBED_SHAPES: Record<string, [number, number]> = {
  landscape: [1920, 1080],
  portrait: [1080, 1920],
  square: [1080, 1080],
  "4:5": [1080, 1350],
};

adminApi.post("/projects/:id/media", async (req, res) => {
  const project = await getProject(idParam(req));
  if (!project) {
    res.status(404).json({ ok: false, error: "Project not found." });
    return;
  }
  const b = body(req);
  const m = readUpload(b);
  const err = await validUpload(m);
  if (err) {
    res.status(400).json({ ok: false, error: err });
    return;
  }
  // The first upload becomes the final work automatically.
  const slot = b.slot === "primary" || project.media.length === 0 ? "primary" : "gallery";
  const replacing = slot === "primary" && b.replace === true ? project.media.find((x) => x.slot === "primary") : undefined;
  const fallbackAlt = slot === "primary" ? project.title : `${project.title} — ${m.kind === "video" ? "clip" : "still"}`;
  await createMedia({ ...m, projectId: project.id, slot, alt: m.alt || fallbackAlt });
  // "Replace" swaps the final work in one step instead of demoting the old one.
  if (replacing) await deleteMedia(replacing.id);
  res.json({ ok: true });
});

/* ---------- Videos by link ---------- */

/** The project already showing this video, if there is one. */
const projectWithVideo = (src: string) =>
  all<{ id: number; title: string }>(
    "SELECT p.id, p.title FROM media m JOIN projects p ON p.id = m.project_id WHERE m.src = ? AND m.deleted_at IS NULL AND p.deleted_at IS NULL LIMIT 1",
    src
  ).then((rows) => rows[0] ?? null);

const BAD_VIDEO_LINK = "Paste a YouTube (including Shorts) or Vimeo link, or a link that ends in .mp4.";

/** What a pasted link leads to: details of a video, or the picture itself, which the browser then uploads like any other file. */
adminApi.get("/link", async (req, res) => {
  let found: Opened;
  try {
    found = await openLink(String(req.query.url ?? "").slice(0, 2000));
  } catch (err) {
    if (!(err instanceof LinkError)) throw err;
    return void res.status(400).json({ error: err.message });
  }
  if ("picture" in found) {
    // Written in pieces, so it's streamed: a host may limit the size of an answer sent whole.
    res.type(found.mime);
    for (let at = 0; at < found.picture.length; at += 256 * 1024) res.write(found.picture.subarray(at, at + 256 * 1024));
    return void res.end();
  }
  const { video } = found;
  res.json({
    kind: video.kind ?? "embed",
    duration: video.duration ?? 0,
    src: video.src,
    title: video.title ?? "",
    poster: video.poster,
    width: video.width,
    height: video.height,
    warning: video.warning ?? "",
    existing: await projectWithVideo(video.src),
  } satisfies VideoInfo);
});

/** Adds a video to the site in one step: a project with the video as its final work, published. */
adminApi.post("/videos", async (req, res) => {
  const b = body(req);
  const category = str(b, "category", 40);
  const video = await resolveVideo(str(b, "url", 2000));
  if (!video) return void res.status(400).json({ error: BAD_VIDEO_LINK });
  if (!isCategory(category)) return void res.status(400).json({ error: "Choose what kind of work it is." });
  const title = str(b, "title", 140) || video.title;
  if (!title) return void res.status(400).json({ error: "Give the video a title." });
  const existing = await projectWithVideo(video.src);
  if (existing) return void res.status(409).json({ error: `That video is already on your site, in “${existing.title}”.` });
  const id = await createProject({
    slug: await uniqueSlug(title),
    category,
    title,
    type: "",
    summary: str(b, "summary", 400),
    client: "",
    year: "",
    role: "",
    software: [],
    details: {},
    link: "",
    featured: false,
    published: false,
    collab: b.gym === true,
    sortOrder: await nextSortOrder(),
  });
  await createMedia({
    projectId: id,
    slot: "primary",
    ...linkedVideo(video, b),
    alt: title,
  });
  await setProjectFlag(id, "published", true);
  const project = await getProject(id);
  res.json({ ok: true, id, href: project ? projectHref(project) : "/" });
});

adminApi.post("/projects/:id/embed", async (req, res) => {
  const project = await getProject(idParam(req));
  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }
  const b = body(req);
  const parsed = await resolveVideo(str(b, "url", 2000));
  if (!parsed) {
    res.status(400).json({ error: BAD_VIDEO_LINK });
    return;
  }
  const slot = b.slot === "primary" || project.media.length === 0 ? "primary" : "gallery";
  const replacing = slot === "primary" && b.replace === true ? project.media.find((x) => x.slot === "primary") : undefined;
  await createMedia({
    projectId: project.id,
    slot,
    ...linkedVideo(parsed, b),
    alt: slot === "primary" ? project.title : `${project.title} — video`,
  });
  if (replacing) await deleteMedia(replacing.id);
  res.json({ ok: true });
});

adminApi.patch("/media/:id", async (req, res) => {
  const b = body(req);
  if (!await updateMediaText(idParam(req), str(b, "alt", 300), str(b, "caption", 300))) return void notFound(res, "This file");
  res.json({ ok: true });
});

adminApi.delete("/media/:id", async (req, res) => {
  const m = await getMedia(idParam(req));
  if (!m || !await deleteMedia(m.id)) return void notFound(res, "This file");
  let unpublished = false;
  let promoted = false;
  const project = m.projectId != null ? await getProject(m.projectId) : null;
  if (project) {
    if (project.media.length === 0) {
      // Nothing left to show: the project goes back to being a draft.
      if (project.published) unpublished = await setProjectFlag(project.id, "published", false);
    } else if (m.slot === "primary") {
      // The next gallery item steps up as the final work.
      promoted = await setPrimary(project.media[0].id);
    }
  }
  res.json({ ok: true, unpublished, promoted });
});

adminApi.post("/media/:id/restore", async (req, res) => {
  const m = await restoreMedia(idParam(req));
  if (!m) return void notFound(res, "That file");
  res.json({ ok: true });
});

adminApi.post("/media/:id/primary", async (req, res) => {
  if (!await setPrimary(idParam(req))) return void notFound(res, "This file");
  res.json({ ok: true });
});

adminApi.post("/media/:id/move", async (req, res) => {
  if (!await moveMedia(idParam(req), int(body(req), "dir") < 0 ? -1 : 1)) return void notFound(res, "This file");
  res.json({ ok: true });
});

/* ---------- Section media (hero, showreel, disciplines, experience, about, contact) ---------- */

async function attachToSection(target: string, create: () => Promise<{ id: number }>): Promise<number | null> {
  const previous = await transaction(async () => {
    const media = await create();
    const prev = await setTargetMediaId(target as never, media.id);
    return prev && prev !== media.id ? prev : null;
  });
  if (previous) await deleteMedia(previous);
  return previous;
}

adminApi.post("/sections/:target/media", async (req, res) => {
  const target = String(req.params.target);
  if (!isSectionTarget(target)) {
    res.status(400).json({ ok: false, error: "Unknown section." });
    return;
  }
  const m = readUpload(body(req));
  const err = await validUpload(m);
  if (err) {
    res.status(400).json({ ok: false, error: err });
    return;
  }
  const name = (await getContent()).profile.name;
  const previous = await attachToSection(target, () => createMedia({ ...m, projectId: null, slot: "site", alt: m.alt || name }));
  res.json({ ok: true, previous });
});

adminApi.post("/sections/:target/embed", async (req, res) => {
  const target = String(req.params.target);
  if (!isSectionTarget(target)) {
    res.status(400).json({ error: "Unknown section." });
    return;
  }
  const b = body(req);
  const parsed = await resolveVideo(str(b, "url", 2000));
  if (!parsed) {
    res.status(400).json({ error: BAD_VIDEO_LINK });
    return;
  }
  const previous = await attachToSection(target, () => createMedia({ projectId: null, slot: "site", ...linkedVideo(parsed, b) }));
  res.json({ ok: true, previous });
});

adminApi.delete("/sections/:target/media", async (req, res) => {
  const target = String(req.params.target);
  if (!isSectionTarget(target)) {
    res.status(400).json({ error: "Unknown section." });
    return;
  }
  const previous = await setTargetMediaId(target, null);
  if (previous) await deleteMedia(previous);
  res.json({ ok: true, previous });
});

/* Undo for section media: put a just-replaced or removed item back. */
adminApi.post("/sections/:target/restore", async (req, res) => {
  const target = String(req.params.target);
  const id = int(body(req), "id");
  if (!isSectionTarget(target) || !await restoreMedia(id)) return void notFound(res, "That file");
  const current = await setTargetMediaId(target, id);
  if (current && current !== id) await deleteMedia(current);
  res.json({ ok: true });
});

/* ---------- Site content ---------- */

/** What's in each picture slot, by target. */
async function mediaSlots(content: SiteContent): Promise<Record<string, Media | null>> {
  const targets = [...SECTION_MEDIA_TARGETS, ...CATEGORIES.map((c) => `discipline:${c.slug}` as const)];
  return Object.fromEntries(await Promise.all(targets.map(async (t) => [t, await getMedia(targetMediaId(content, t))] as const)));
}

/** The site exactly as visitors get it, never from the cache. With ?page=/work/…, a project's page too. */
adminApi.get("/site", async (req, res) => {
  const [site, project] = await Promise.all([buildSitePayload(), projectPayloadFor(String(req.query.page ?? "/"))]);
  const payload: EditorPayload = { site: project ? { ...site, project } : site, slots: await mediaSlots(site.content) };
  res.json(payload);
});

adminApi.get("/content", async (_req, res) => {
  const content = await getContent();
  const payload: AdminContentPayload = {
    content,
    slots: await mediaSlots(content),
    maxUploadMb: Math.round(MAX_UPLOAD_BYTES / 1048576),
  };
  res.json(payload);
});

/** A list editor's rows, uncut: shortening the JSON would make it unreadable and save an empty list. */
const rowsOf = (b: Body, key: string) => (typeof b[key] === "string" ? (b[key] as string) : "[]");

function parseJsonList<T>(raw: string, pick: (x: Record<string, unknown>) => T | null, max = 20): T[] {
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x) => (x && typeof x === "object" ? pick(x as Record<string, unknown>) : null))
      .filter((x): x is T => x !== null)
      .slice(0, max);
  } catch {
    return [];
  }
}

function cleanUrl(raw: string): string | null {
  if (!raw) return "";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Social fields ("@handle" or a full link) → validated profile links. */
function readSocials(b: Body, prefix: string): { socials: Social[]; errors: Record<string, string> | null } {
  const socials: Social[] = [];
  const errors: Record<string, string> = {};
  for (const platform of SOCIAL_PLATFORMS) {
    const url = cleanUrl(socialUrlFrom(platform, str(b, `${prefix}${platform}`, 300)));
    if (url === null) errors[`${prefix}${platform}`] = "Not a valid handle or web address.";
    else if (url) socials.push({ platform, url });
  }
  return { socials, errors: Object.keys(errors).length ? errors : null };
}

const CONTENT_KEYS = ["profile", "about", "experience", "contact", "services", "tools", "showreel", "faq", "copy", "theme"] as const;
const FAQ_MAX = 30;
const contentKey = (s: string) => (CONTENT_KEYS as readonly string[]).includes(s) ? (s as (typeof CONTENT_KEYS)[number]) : null;

adminApi.get("/content/:section/history", async (req, res) => {
  const key = contentKey(String(req.params.section));
  if (!key) return void notFound(res, "That section");
  res.json({ items: await contentHistory(key) });
});

adminApi.post("/content/:section/revert", async (req, res) => {
  const key = contentKey(String(req.params.section));
  if (!key || !await revertContent(key, int(body(req), "id"))) return void notFound(res, "That version");
  res.json({ ok: true });
});

adminApi.put("/content/:section", async (req, res) => {
  const section = String(req.params.section);
  const b = body(req);
  const current = await getContent();
  const fail = (message: string, errors?: Record<string, string>) => res.status(400).json({ message, errors } satisfies FormResult);

  switch (section) {
    case "profile": {
      const name = str(b, "name", 80);
      if (!name) return fail("Name is required.", { name: "Your name is shown across the site." });
      await saveContent("profile", {
        ...current.profile,
        name,
        tagline: str(b, "tagline", 160),
        greeting: str(b, "greeting", 40),
        intro: str(b, "intro", 300),
        location: str(b, "location", 80),
      });
      break;
    }
    case "about":
      await saveContent("about", {
        ...current.about,
        title: str(b, "title", 120),
        body: str(b, "body", 5000),
      });
      break;
    case "experience": {
      const gym = readSocials(b, "gym_social_");
      if (gym.errors) return fail("Some of the collaboration's links aren't valid.", gym.errors);
      await saveContent("experience", {
        ...current.experience,
        title: str(b, "title", 160),
        description: str(b, "description", 1200),
        months: Math.max(0, Math.min(600, int(b, "months"))),
        organisation: str(b, "organisation", 120),
        period: str(b, "period", 80),
        responsibilities: parseJsonList(
          rowsOf(b, "responsibilities"),
          (x) => (s(x.title, 80) ? { title: s(x.title, 80), text: s(x.text, 400) } : null),
          8
        ),
        socials: gym.socials,
        letterCaption: str(b, "letterCaption", 160),
        certificateCaption: str(b, "certificateCaption", 160),
        navLabel: str(b, "navLabel", 24) || DEFAULT_CONTENT.experience.navLabel,
        workTitle: str(b, "workTitle", 140) || DEFAULT_CONTENT.experience.workTitle,
        story: str(b, "story", 5000),
        highlights: parseJsonList(rowsOf(b, "highlights"), (x) => (s(x.title, 80) ? { title: s(x.title, 80), text: s(x.text, 400) } : null), 8),
      });
      break;
    }
    case "contact": {
      const email = str(b, "email", 200);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email address doesn't look right.", { email: "Check this address — e.g. you@gmail.com" });
      const { socials, errors: linkErrors } = readSocials(b, "social_");
      if (linkErrors) return fail("Some links aren't valid web addresses.", linkErrors);
      await saveContent("contact", {
        ...current.contact,
        email,
        phone: str(b, "phone", 40),
        whatsapp: str(b, "whatsapp", 40),
        socials,
      });
      break;
    }
    case "services":
      await saveContent("services", {
        intro: str(b, "intro", 800),
        disciplines: CATEGORIES.map((c) => {
          const prev = current.services.disciplines.find((d) => d.slug === c.slug);
          return {
            ...prev,
            slug: c.slug,
            title: str(b, `title_${c.slug}`, 60) || prev?.title || c.label,
            tagline: str(b, `tagline_${c.slug}`, 120),
            description: str(b, `description_${c.slug}`, 600),
            deliverables: str(b, `deliverables_${c.slug}`, 1000)
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean)
              .slice(0, 8),
          };
        }),
        practices: parseJsonList(
          rowsOf(b, "practices"),
          (x) => (s(x.title, 80) ? { title: s(x.title, 80), text: s(x.text, 300) } : null),
          6
        ),
      });
      break;
    case "tools":
      await saveContent(
        "tools",
        parseJsonList(rowsOf(b, "tools"), (x) => (s(x.name, 60) ? { name: s(x.name, 60), use: s(x.use, 80) } : null), 16)
      );
      break;
    case "showreel":
      await saveContent("showreel", {
        ...current.showreel,
        title: str(b, "title", 140) || DEFAULT_CONTENT.showreel.title,
        caption: str(b, "caption", 400),
      });
      break;
    case "faq": {
      const rows = parseJsonList(rowsOf(b, "items"), (x) => ({ q: s(x.q, 200), a: s(x.a, 2000) }), 100).filter((r) => r.q || r.a);
      // A half-filled row would vanish from the site without a word, so say which one it is.
      const half = rows.findIndex((r) => !r.q || !r.a);
      if (half >= 0) return fail(rows[half].q ? `“${rows[half].q}” needs an answer.` : `The answer starting “${rows[half].a.slice(0, 40)}” needs a question.`);
      if (rows.length > FAQ_MAX) return fail(`That's ${rows.length} questions — ${FAQ_MAX} is the most the page can hold.`);
      await saveContent("faq", {
        title: str(b, "title", 140) || DEFAULT_CONTENT.faq.title,
        items: rows,
      });
      break;
    }
    case "copy": {
      // Every key of SiteCopy; an emptied field falls back to the original wording.
      const next = { ...current.copy };
      for (const key of Object.keys(DEFAULT_CONTENT.copy) as (keyof SiteCopy)[]) {
        if (!(key in b)) continue;
        next[key] = str(b, key, 400) || DEFAULT_CONTENT.copy[key];
      }
      // Sent along with every section, so usually nothing in it has changed.
      if (JSON.stringify(next) !== JSON.stringify(current.copy)) await saveContent("copy", next);
      break;
    }
    case "theme": {
      const hex = (key: string, fallback: string) => {
        const v = str(b, key, 9);
        return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : fallback;
      };
      await saveContent("theme", {
        teal: hex("teal", DEFAULT_CONTENT.theme.teal),
        accent: hex("accent", DEFAULT_CONTENT.theme.accent),
      });
      break;
    }
    default:
      return fail("Unknown section.");
  }
  res.json({ ok: true, message: "Saved — live on the site now." } satisfies FormResult);
});

/* ---------- Enquiries ---------- */

adminApi.get("/enquiries", async (req, res) => {
  const status = String(req.query.status ?? "") as EnquiryStatus;
  const payload: EnquiriesPayload = {
    items: (req.query.status as string) === "trash" ? await listDeletedEnquiries() : await listEnquiries(ENQUIRY_STATUSES.includes(status) ? status : undefined, String(req.query.q ?? "")),
    counts: await enquiryCounts(),
  };
  res.json(payload);
});

/* Bulk inbox actions: { ids: number[], status } or { ids, delete: true } */
adminApi.post("/enquiries/bulk", async (req, res) => {
  const b = body(req);
  const ids = Array.isArray(b.ids) ? (b.ids as unknown[]).map(Number).filter(Number.isInteger).slice(0, 500) : [];
  if (!ids.length) {
    res.status(400).json({ error: "Select at least one enquiry." });
    return;
  }
  if (b.delete === true) {
    res.json({ ok: true, changed: await countWhere(ids, deleteEnquiry) });
    return;
  }
  const status = str(b, "status", 20) as EnquiryStatus;
  if (!ENQUIRY_STATUSES.includes(status)) {
    res.status(400).json({ error: "Unknown status." });
    return;
  }
  res.json({ ok: true, changed: await setEnquiriesStatus(ids, status) });
});

adminApi.get("/enquiries/:id", async (req, res) => {
  const e = await getEnquiry(idParam(req));
  if (!e) {
    res.status(404).json({ error: "Enquiry not found." });
    return;
  }
  // Reading never changes data; the editor marks it read with a PATCH when it opens.
  res.json(e);
});

adminApi.patch("/enquiries/:id", async (req, res) => {
  const b = body(req);
  const id = idParam(req);
  if (!await getEnquiry(id)) return void notFound(res, "This enquiry");
  if ("status" in b) {
    const status = str(b, "status", 20) as EnquiryStatus;
    if (!ENQUIRY_STATUSES.includes(status)) {
      res.status(400).json({ error: "Unknown status." });
      return;
    }
    await setEnquiryStatus(id, status);
  }
  if ("notes" in b) await setEnquiryNotes(id, str(b, "notes", 5000));
  res.json({ ok: true });
});

adminApi.delete("/enquiries/:id", async (req, res) => {
  const id = idParam(req);
  const done = req.query.forever ? await purgeEnquiry(id) : await deleteEnquiry(id);
  if (!done) return void notFound(res, "This enquiry");
  res.json({ ok: true });
});

/* Undo for deletes: { ids: number[] } back out of the trash. */
adminApi.post("/enquiries/restore", async (req, res) => {
  const b = body(req);
  const ids = Array.isArray(b.ids) ? (b.ids as unknown[]).map(Number).filter(Number.isInteger).slice(0, 500) : [];
  res.json({ ok: true, changed: await countWhere(ids, restoreEnquiry) });
});

/* ---------- Settings ---------- */

adminApi.get("/settings", async (_req, res) => {
  let files = 0;
  let bytes = 0;
  try {
    for (const f of fs.readdirSync(UPLOAD_DIR)) {
      files++;
      bytes += fs.statSync(path.join(UPLOAD_DIR, f)).size;
    }
  } catch {
    /* no uploads yet */
  }
  const saved = await storedMailConfig();
  const payload: SettingsPayload = {
    provider: await mailProvider(),
    mailSource: await mailSource(),
    mailForm: {
      provider: saved?.provider ?? "smtp",
      host: saved?.host ?? "smtp.gmail.com",
      port: saved?.port ?? 465,
      user: saved?.user ?? "",
      from: saved?.from ?? "",
      to: saved?.to ?? "",
      hasPassword: !!saved?.pass,
      hasResendKey: !!saved?.resendKey,
    },
    smtpHost: process.env.SMTP_HOST || saved?.host || "",
    recipient: await mailRecipient(),
    dataDir: DATA_DIR,
    files,
    bytes,
    maxUploadBytes: MAX_UPLOAD_BYTES,
    snapshots: (() => {
      try {
        const names = fs.readdirSync(path.join(DATA_DIR, "snapshots")).filter((f) => /^visuals-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
        return { count: names.length, latest: names.at(-1)?.slice(8, 18) ?? null };
      } catch {
        return { count: 0, latest: null };
      }
    })(),
    samples: await countSamples(),
  };
  res.json(payload);
});

adminApi.post("/password", async (req, res) => {
  const b = body(req);
  const current = String(b.current ?? "");
  const next = String(b.next ?? "");
  const confirm = String(b.confirm ?? "");
  const { ip } = clientInfo(req);
  const fail = (message: string) => res.status(400).json({ message } satisfies FormResult);
  if (!(await rateLimit(`pwchange:${ip}`, 8, 15 * 60_000)).ok) return fail("Too many attempts. Try again later.");
  if (!await checkCredentials(adminUsername(), current)) return fail("Your current password is incorrect.");
  if (next.length < 10) return fail("Use at least 10 characters for the new password.");
  if (next !== confirm) return fail("The new passwords don't match.");
  if (next === current) return fail("Choose a password different from the current one.");
  await setAdminPassword(next);
  await revokeOtherSessions(req);
  res.json({ ok: true, message: "Password updated. Other signed-in devices have been signed out." } satisfies FormResult);
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

adminApi.put("/mail-config", async (req, res) => {
  const b = body(req);
  const fail = (message: string, errors?: Record<string, string>) =>
    res.status(400).json({ message, errors } satisfies FormResult);
  const prev = await storedMailConfig();
  const provider = b.provider === "resend" ? "resend" : "smtp";
  const to = str(b, "to", 200);
  const from = str(b, "from", 200);
  if (to && !EMAIL_RE.test(to)) return fail("That recipient address doesn't look right.", { to: "Check this address." });
  if (provider === "resend") {
    const resendKey = str(b, "resendKey", 200) || prev?.resendKey || "";
    if (!resendKey) return fail("Paste your Resend API key.", { resendKey: "Required." });
    await saveMailConfig({ provider, host: "", port: 465, user: "", pass: "", resendKey, from, to });
  } else {
    const host = str(b, "host", 200);
    const port = int(b, "port") || 465;
    const user = str(b, "user", 200);
    const pass = String(b.pass ?? "").replace(/\s+/g, "").slice(0, 200) || prev?.pass || "";
    const errors: Record<string, string> = {};
    if (!/^[a-z0-9.-]+$/i.test(host)) errors.host = "e.g. smtp.gmail.com";
    if (port < 1 || port > 65535) errors.port = "Usually 465 or 587.";
    if (!EMAIL_RE.test(user)) errors.user = "The email address you sign in with.";
    if (!pass) errors.pass = "Required — for Gmail, an App Password.";
    if (Object.keys(errors).length) return fail("Please fix the highlighted fields.", errors);
    await saveMailConfig({ provider, host, port, user, pass, resendKey: "", from, to });
  }
  res.json({ ok: true, message: "Email settings saved. Send a test email to check them." } satisfies FormResult);
});

adminApi.delete("/mail-config", async (_req, res) => {
  await saveMailConfig(null);
  res.json({ ok: true });
});

adminApi.get("/backup", async (_req, res, next) => {
  streamBackup(res).catch(next);
});

adminApi.post("/test-email", async (_req, res) => {
  if (!await mailProvider()) {
    res.status(400).json({ message: "Email isn't configured yet — see the setup steps below." } satisfies FormResult);
    return;
  }
  if (!await mailRecipient()) {
    res.status(400).json({ message: "Add a contact email (or MAIL_TO) first." } satisfies FormResult);
    return;
  }
  try {
    await sendTestEmail();
    res.json({ ok: true, message: `Test email sent to ${await mailRecipient()}.` } satisfies FormResult);
  } catch (err) {
    res.status(502).json({ message: `Sending failed: ${err instanceof Error ? err.message : "unknown error"}` } satisfies FormResult);
  }
});

adminApi.delete("/samples", async (_req, res) => {
  const ids = await deleteSampleProjects();
  res.json({ ok: true, removed: ids.length, ids });
});

adminApi.get("/sessions", async (req, res) => {
  res.json({ items: await listSessions(req) });
});

adminApi.delete("/sessions/:id", async (req, res) => {
  if (!await revokeSession(req, String(req.params.id))) return void notFound(res, "That device");
  res.json({ ok: true });
});

adminApi.post("/sessions/revoke-others", async (req, res) => {
  await revokeOtherSessions(req);
  res.json({ ok: true, message: "Signed out everywhere else." } satisfies FormResult);
});
