import { api } from "@/lib/api";
import { disciplineName } from "@/lib/categories";
import type { ProjectCardData } from "@/lib/cards";
import { DEFAULT_CONTENT } from "@/lib/content-defaults";
import { SOCIAL_PLATFORMS, type ContentKey, type SiteContent, type Social } from "@/lib/content-types";
import { getAt, setAt } from "@/lib/edit";
import { socialUrlFrom } from "@/lib/format";
import type { EditorPayload, SitePayload } from "@/lib/payloads";
import type { MediaLite, ProjectWithMedia, UploadedMedia } from "@/lib/types";
import type { ListDef } from "./site-parts";
import { clearSectionMedia, saveContentAction, saveProject, setSectionLink, setSectionMedia } from "./actions";
import type { LinkBody } from "./links";

/*
 * The visual editor's unsaved version of the site. Nothing here is live until `saveDraft`, which goes
 * through the same calls as the ordinary forms; `previewOf` shows it the way the server will store it,
 * so what's on screen before saving is what visitors get after.
 */

/** A picture or video chosen but not saved yet: an uploaded file, or a video link. */
export type Staged = { lite: MediaLite } & ({ upload: UploadedMedia } | { link: LinkBody });

export interface Draft {
  content: SiteContent;
  /** Changed picture slots; null = emptied. */
  slots: Record<string, Staged | null>;
  /** Changed project texts by project id, e.g. { "12": { title: "…", "details.purpose": "…" } }. */
  projects: Record<string, Record<string, string>>;
}

export const startDraft = (base: EditorPayload): Draft => ({ content: base.site.content, slots: {}, projects: {} });

const KEYS = Object.keys(DEFAULT_CONTENT) as ContentKey[];
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const changedKeys = (base: EditorPayload, d: Draft) => KEYS.filter((k) => !same(d.content[k], base.site.content[k]));

/** How many separate things a save would change. */
export const countChanges = (base: EditorPayload, d: Draft) => changedKeys(base, d).length + Object.keys(d.slots).length + Object.keys(d.projects).length;

/* ---------- Texts ---------- */

function projectPath(path: string): { id: string; field: string } | null {
  const m = path.match(/^project\.(\d+)\.(.+)$/);
  return m ? { id: m[1], field: m[2] } : null;
}

const asText = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v === undefined || v === null ? "" : String(v));

export function readText(d: Draft, path: string, project?: ProjectWithMedia | ProjectCardData): string {
  const p = projectPath(path);
  if (!p) return asText(getAt(d.content, path));
  return d.projects[p.id]?.[p.field] ?? asText(getAt(project, p.field));
}

/** `saved` is the project's stored text, so typing the original back leaves nothing to save. */
export function writeText(d: Draft, path: string, value: string, saved?: string): Draft {
  const p = projectPath(path);
  if (!p) return { ...d, content: setAt(d.content, path, path === "experience.months" ? Number(value) || 0 : value) };
  const patch = { ...d.projects[p.id], [p.field]: value };
  if (saved === value) delete patch[p.field];
  const projects = { ...d.projects, [p.id]: patch };
  if (!Object.keys(patch).length) delete projects[p.id];
  return { ...d, projects };
}

export function writeSocial(d: Draft, path: string, platform: Social["platform"], url: string): Draft {
  const now = getAt(d.content, path) as Social[];
  const next = SOCIAL_PLATFORMS.flatMap((p) => {
    const value = p === platform ? url : (now.find((s) => s.platform === p)?.url ?? "");
    return value ? [{ platform: p, url: value }] : [];
  });
  return { ...d, content: setAt(d.content, path, next) };
}

/* ---------- Lists ---------- */

type Row = Record<string, string> | string;

export const rowsAt = (d: Draft, path: string) => (getAt(d.content, path) as Row[] | undefined) ?? [];

/** Adds, removes or moves a row; the page and the panel both use this. */
export function changeRows(d: Draft, def: ListDef, op: "up" | "down" | "remove" | "add", index: number): Draft {
  const rows = [...rowsAt(d, def.path)];
  if (op === "add") {
    if (rows.length >= def.max) return d;
    rows.splice(index + 1, 0, def.blank);
  } else if (op === "remove") rows.splice(index, 1);
  else {
    const to = op === "up" ? index - 1 : index + 1;
    if (to < 0 || to >= rows.length) return d;
    [rows[index], rows[to]] = [rows[to], rows[index]];
  }
  return { ...d, content: setAt(d.content, def.path, rows) };
}

/* ---------- What the page shows ---------- */

const tidy = (s: string) => s.trim();
const socials = (list: Social[]): Social[] => list.map((s) => ({ ...s, url: socialUrlFrom(s.platform, s.url) })).filter((s) => s.url);

/** The same fallbacks and tidying the server applies when saving (server/admin-api.ts). Rows stay in place so the page and the draft count alike. */
function asStored(c: SiteContent): SiteContent {
  const d = DEFAULT_CONTENT;
  const copy = { ...c.copy };
  for (const key of Object.keys(d.copy) as (keyof typeof copy)[]) copy[key] = tidy(copy[key]) || d.copy[key];
  const saved = c.services.disciplines;
  return {
    ...c,
    copy,
    showreel: { ...c.showreel, title: tidy(c.showreel.title) || d.showreel.title },
    faq: { ...c.faq, title: tidy(c.faq.title) || d.faq.title },
    experience: {
      ...c.experience,
      navLabel: tidy(c.experience.navLabel) || d.experience.navLabel,
      workTitle: tidy(c.experience.workTitle) || d.experience.workTitle,
      socials: socials(c.experience.socials),
    },
    contact: { ...c.contact, socials: socials(c.contact.socials) },
    services: { ...c.services, disciplines: saved.map((x) => ({ ...x, title: tidy(x.title) || disciplineName({ disciplines: [] }, x.slug) })) },
  };
}

const software = (text: string) =>
  text
    .split(/[,\n]/)
    .map(tidy)
    .filter(Boolean)
    .slice(0, 12);

function patched<T extends object>(project: T, patch: Record<string, string> | undefined): T {
  let out = project;
  for (const [field, value] of Object.entries(patch ?? {})) out = setAt(out, field, field === "software" ? software(value) : value);
  return out;
}

const PORTRAIT: MediaLite = { kind: "image", src: "/profile.webp", poster: "", thumb: "", width: 512, height: 512, duration: 0, alt: "", caption: "" };

export function previewOf(base: EditorPayload, d: Draft): SitePayload {
  const { site } = base;
  const content = asStored(d.content);
  const slot = (target: string, saved: MediaLite | null) => (target in d.slots ? (d.slots[target]?.lite ?? null) : saved);
  // Without a photo of its own the site falls back to the built-in portrait.
  const hero = slot("profile", base.slots.profile && site.slots.hero) ?? { ...PORTRAIT, alt: content.profile.name };
  // About borrows the main photo until it has one of its own.
  const ownAbout = slot("about", base.slots.about ? site.slots.about : null);
  const projects = site.projects.map((p) => ({ ...patched(p, d.projects[p.id]), categoryLabel: disciplineName(content.services, p.category) }));
  const near = (p: ProjectCardData | null) => p && patched(p, d.projects[p.id]);
  return {
    ...site,
    content,
    projects,
    slots: {
      ...site.slots,
      hero,
      about: ownAbout ?? (hero.kind !== "embed" ? hero : null),
      experience: slot("experience", site.slots.experience),
      letter: slot("letter", site.slots.letter),
      certificate: slot("certificate", site.slots.certificate),
      contact: slot("contact", site.slots.contact),
      showreel: slot("showreel", site.slots.showreel),
      disciplines: Object.fromEntries(content.services.disciplines.map(({ slug }) => [slug, slot(`discipline:${slug}`, site.slots.disciplines[slug] ?? null)])),
    },
    ...(site.project && {
      project: {
        ...site.project,
        project: patched(site.project.project, d.projects[site.project.project.id]),
        prev: near(site.project.prev),
        next: near(site.project.next),
      },
    }),
  };
}

/* ---------- Saving ---------- */

/** One section as the fields its form would send. */
function formOf(key: ContentKey, c: SiteContent, saved: SiteContent): Record<string, unknown> {
  const links = (prefix: string, list: Social[]) => Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [prefix + p, list.find((s) => s.platform === p)?.url ?? ""]));
  switch (key) {
    case "experience":
      return {
        ...c.experience,
        responsibilities: JSON.stringify(c.experience.responsibilities),
        highlights: JSON.stringify(c.experience.highlights),
        ...links("gym_social_", c.experience.socials),
      };
    case "contact":
      return { ...c.contact, ...links("social_", c.contact.socials) };
    case "services":
      return {
        intro: c.services.intro,
        practices: JSON.stringify(c.services.practices),
        ...Object.fromEntries(
          c.services.disciplines.flatMap((d) => [
            [`title_${d.slug}`, d.title],
            [`tagline_${d.slug}`, d.tagline],
            [`description_${d.slug}`, d.description],
            [`deliverables_${d.slug}`, d.deliverables.join("\n")],
          ])
        ),
      };
    case "tools":
      return { tools: JSON.stringify(c.tools) };
    case "faq":
      return { title: c.faq.title, items: JSON.stringify(c.faq.items) };
    case "copy":
      return Object.fromEntries(Object.entries(c.copy).filter(([k, v]) => v !== saved.copy[k as keyof typeof saved.copy]));
    default:
      return { ...c[key] };
  }
}

const formData = (fields: Record<string, unknown>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) if (typeof v === "string" || typeof v === "number") fd.set(k, String(v));
  return fd;
};

async function saveProjectText(id: string, patch: Record<string, string>): Promise<{ ok?: boolean; message?: string }> {
  // The rest of the project is sent back as it is now, so nothing else about it changes.
  const p = await api<ProjectWithMedia>(`/api/admin/projects/${id}`);
  const text = (field: string) => patch[field] ?? asText(getAt(p, field));
  const details = { ...p.details, ...Object.fromEntries(Object.entries(patch).flatMap(([k, v]) => (k.startsWith("details.") ? [[k.slice(8), v]] : []))) };
  const fields: Record<string, string> = { id, slug: p.slug, category: p.category };
  for (const f of ["title", "type", "summary", "client", "year", "role", "software", "link"]) fields[f] = text(f);
  for (const [k, v] of Object.entries(details)) fields[`d_${k}`] = v;
  for (const flag of ["featured", "published", "collab"] as const) if (p[flag]) fields[flag] = "on";
  const res = await saveProject({}, formData(fields));
  return { ok: res.ok, message: `${p.title}: ${Object.values(res.errors ?? {})[0] ?? res.message ?? ""}` };
}

export interface SaveResult {
  /** What went wrong, and where: a path in the draft to open. */
  problems: { message: string; at: string }[];
  /** Everything that went live. */
  done: { keys: ContentKey[]; slots: string[]; projects: string[] };
}

/** One at a time: pictures and texts of a section are stored together, so parallel saves could undo each other. */
export async function saveDraft(base: EditorPayload, d: Draft): Promise<SaveResult> {
  const out: SaveResult = { problems: [], done: { keys: [], slots: [], projects: [] } };
  for (const key of changedKeys(base, d)) {
    const fields = formOf(key, d.content, base.site.content);
    const wording = key === "copy" ? Object.fromEntries(Object.entries(fields).map(([k, v]) => [`copy.${k}`, v])) : fields;
    const res = await saveContentAction({}, formData({ ...wording, section: key }));
    if (res.ok) out.done.keys.push(key);
    else {
      const [field, detail] = Object.entries(res.errors ?? {})[0] ?? [];
      const social = field?.match(/(gym_)?social_/);
      out.problems.push({ message: detail ? `${res.message} ${detail}` : (res.message ?? "Couldn't save."), at: social ? `${key}.socials` : field ? `${key}.${field}` : key });
    }
  }
  for (const [target, staged] of Object.entries(d.slots)) {
    let error = "";
    try {
      if (!staged) await clearSectionMedia(formData({ target }));
      else {
        const res = "upload" in staged ? await setSectionMedia(target, staged.upload) : await setSectionLink(target, staged.link);
        if (!res.ok) error = res.error ?? "Couldn't save the picture.";
      }
    } catch {
      error = "Couldn't save the picture.";
    }
    if (error) out.problems.push({ message: error, at: `slot:${target}` });
    else out.done.slots.push(target);
  }
  for (const [id, patch] of Object.entries(d.projects)) {
    const res = await saveProjectText(id, patch).catch(() => ({ ok: false, message: "Couldn't save a project." }));
    if (res.ok) out.done.projects.push(id);
    else out.problems.push({ message: res.message ?? "Couldn't save a project.", at: `project.${id}` });
  }
  return out;
}

/**
 * The draft on top of a freshly loaded site: what was saved is dropped from it, and what wasn't, or was
 * typed in the meantime, stays. Parts nobody touched here follow the fresh copy.
 */
export function rebase(base: EditorPayload, fresh: EditorPayload, sent: Draft, now: Draft, done: SaveResult["done"] = { keys: [], slots: [], projects: [] }): Draft {
  const waiting = changedKeys(base, sent).filter((k) => !done.keys.includes(k));
  const content = { ...fresh.site.content } as Record<ContentKey, unknown>;
  for (const key of KEYS) if (now.content[key] !== sent.content[key] || waiting.includes(key)) content[key] = now.content[key];
  const left = <T>(all: Record<string, T>, was: Record<string, T>, saved: string[]) => Object.fromEntries(Object.entries(all).filter(([k, v]) => v !== was[k] || !saved.includes(k)));
  return { content: content as unknown as SiteContent, slots: left(now.slots, sent.slots, done.slots), projects: left(now.projects, sent.projects, done.projects) };
}
