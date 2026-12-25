import { all, get, run, transaction } from "./db";
import { DEFAULT_CONTENT } from "@/lib/content-defaults";
import { SECTION_MEDIA_TARGETS, type ContentKey, type SectionMediaTarget, type SiteContent } from "@/lib/content-types";
import { isCategory } from "@/lib/categories";

function merge<T>(fallback: T, stored: unknown): T {
  if (Array.isArray(fallback)) return (Array.isArray(stored) ? stored : fallback) as T;
  if (fallback && typeof fallback === "object" && stored && typeof stored === "object") {
    return { ...fallback, ...(stored as object) } as T;
  }
  return fallback;
}

export async function getContent(): Promise<SiteContent> {
  const rows = await all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as Record<ContentKey, unknown>;
  for (const key of Object.keys(DEFAULT_CONTENT) as ContentKey[]) {
    let parsed: unknown = undefined;
    const raw = stored.get(key);
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = undefined;
      }
    }
    out[key] = merge(DEFAULT_CONTENT[key], parsed);
  }
  return out as unknown as SiteContent;
}

/* ---------- Section media slots ---------- */

export function isSectionTarget(t: string): t is SectionMediaTarget {
  return (SECTION_MEDIA_TARGETS as readonly string[]).includes(t) || (t.startsWith("discipline:") && isCategory(t.slice(11)));
}

export function targetMediaId(c: SiteContent, t: SectionMediaTarget): number | null {
  if (t.startsWith("discipline:")) {
    return c.services.disciplines.find((d) => d.slug === t.slice(11))?.mediaId ?? null;
  }
  if (t === "profile" || t === "about") return c[t].portraitId;
  if (t === "letter") return c.experience.letterId ?? null;
  if (t === "certificate") return c.experience.certificateId ?? null;
  return c[t as "experience" | "contact" | "showreel"].mediaId;
}

// Swapping a picture isn't a text edit worth a history entry.
const NO_HISTORY = { history: false } as const;

/** Points a slot at a media row; returns the id it replaced. */
export async function setTargetMediaId(t: SectionMediaTarget, id: number | null): Promise<number | null> {
  const c = await getContent();
  const previous = targetMediaId(c, t);
  if (t.startsWith("discipline:")) {
    const slug = t.slice(11);
    await saveContent("services", {
      ...c.services,
      disciplines: c.services.disciplines.map((d) => (d.slug === slug ? { ...d, mediaId: id } : d)),
    }, NO_HISTORY);
  } else if (t === "letter") {
    await saveContent("experience", { ...c.experience, letterId: id }, NO_HISTORY);
  } else if (t === "certificate") {
    await saveContent("experience", { ...c.experience, certificateId: id }, NO_HISTORY);
  } else if (t === "profile" || t === "about") {
    await saveContent(t, { ...c[t], portraitId: id } as SiteContent[typeof t], NO_HISTORY);
  } else {
    const key = t as "experience" | "contact" | "showreel";
    await saveContent(key, { ...c[key], mediaId: id } as SiteContent[typeof key], NO_HISTORY);
  }
  return previous;
}

const HISTORY_KEEP = 25;

/**
 * Saves a section. Unless told otherwise, the version being replaced goes into
 * settings_history first, so the editor can step back to it.
 */
export async function saveContent<K extends ContentKey>(key: K, value: SiteContent[K], opts: { history?: boolean } = {}) {
  const next = JSON.stringify(value);
  await transaction(async () => {
    if (opts.history !== false) {
      const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key);
      if (row && row.value !== next) {
        await run("INSERT INTO settings_history (key, value) VALUES (?, ?)", key, row.value);
        await run(
          "DELETE FROM settings_history WHERE key = ? AND id NOT IN (SELECT id FROM settings_history WHERE key = ? ORDER BY id DESC LIMIT ?)",
          key,
          key,
          HISTORY_KEEP
        );
      }
    }
    await run(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      key,
      next
    );
  });
}

export async function contentHistory(key: ContentKey): Promise<{ id: number; savedAt: string }[]> {
  const rows = await all<{ id: number; saved_at: string }>("SELECT id, saved_at FROM settings_history WHERE key = ? ORDER BY id DESC", key);
  return rows.map((r) => ({ id: r.id, savedAt: r.saved_at }));
}
/* Media is managed on its own, so a reverted version keeps today's pictures and videos (…Id fields). */
function keepCurrentMedia(old: unknown, current: unknown): unknown {
  if (Array.isArray(old)) {
    return old.map((item) => {
      const match = Array.isArray(current)
        ? current.find((c) => c && typeof c === "object" && "slug" in c && (c as { slug: unknown }).slug === (item as { slug?: unknown })?.slug)
        : undefined;
      return match ? keepCurrentMedia(item, match) : item;
    });
  }
  if (old && typeof old === "object" && current && typeof current === "object") {
    const out: Record<string, unknown> = { ...(old as Record<string, unknown>) };
    for (const [k, v] of Object.entries(current as Record<string, unknown>)) {
      if (/Id$/.test(k)) out[k] = v;
      else if (k in out) out[k] = keepCurrentMedia(out[k], v);
    }
    return out;
  }
  return old;
}

/** Brings back an earlier version of a section (the current one goes into history, so this can be undone too). */
export async function revertContent(key: ContentKey, historyId: number): Promise<boolean> {
  const row = await get<{ value: string }>("SELECT value FROM settings_history WHERE id = ? AND key = ?", historyId, key);
  if (!row) return false;
  const restored = keepCurrentMedia(JSON.parse(row.value), (await getContent())[key]) as SiteContent[typeof key];
  await saveContent(key, restored);
  return true;
}
