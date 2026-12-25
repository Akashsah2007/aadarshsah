import type { SitePayload } from "./payloads";

/*
 * The visual editor (Admin → Edit site → Edit on the page) shows the real site in a frame. Inside that
 * frame, and only there, every text, picture and project carries a mark saying where it's stored.
 * Visitors' pages never carry any of this.
 */
export const EDITING =
  typeof window !== "undefined" &&
  (() => {
    try {
      // Null unless the page around this one is on the same address.
      return !!window.frameElement?.hasAttribute("data-site-editor");
    } catch {
      return false;
    }
  })();

const mark = (attrs: Record<string, string>) => (EDITING ? attrs : undefined);

/** Text you can type on, stored at `path` ("copy.workTitle", "faq.items.2.q"). `multi`: several paragraphs. */
export const ed = (path: string, multi = false) => mark({ "data-edit": path, ...(multi ? { "data-edit-multi": "" } : {}) });
/** Something shown differently from how it's stored (dates, hints): clicking it opens its field in the panel. */
export const pick = (path: string) => mark({ "data-pick": path });
/** A picture or video slot ("profile", "discipline:videography"). */
export const slotMark = (target: string) => mark({ "data-media": target });
export const projectMark = (id: number) => mark({ "data-project": String(id) });
/** One row of a list that can be moved, removed or added to. */
export const itemMark = (list: string, index: number) => mark({ "data-item": `${list}.${index}` });

/* ---------- Values by path ---------- */

type Node = Record<string, unknown> | unknown[];

/** Lists are indexed by number, or by slug where the rows have one ("services.disciplines.videography.title"). */
function indexIn(node: Node, key: string): string | number {
  if (!Array.isArray(node)) return key;
  if (/^\d+$/.test(key)) return Number(key);
  return node.findIndex((x) => (x as { slug?: string } | null)?.slug === key);
}

export function getAt(root: unknown, path: string): unknown {
  let node: unknown = root;
  for (const key of path.split(".")) {
    if (!node || typeof node !== "object") return undefined;
    node = (node as Record<string | number, unknown>)[indexIn(node as Node, key)];
  }
  return node;
}

/** A copy of `root` with the value at `path` replaced; everything not on the way there is shared. */
export function setAt<T>(root: T, path: string, value: unknown): T {
  const [key, ...rest] = path.split(".");
  const node = (root ?? {}) as unknown as Node;
  const at = indexIn(node, key);
  if (at === -1) return root;
  const copy = (Array.isArray(node) ? [...node] : { ...node }) as Record<string | number, unknown>;
  copy[at] = rest.length ? setAt(copy[at], rest.join("."), value) : value;
  return copy as unknown as T;
}

/* ---------- Messages between the editor and the page ---------- */

/** What was clicked on the page. */
export type Target = { kind: "field"; path: string } | { kind: "media"; target: string } | { kind: "project"; id: number };

export type ToPage =
  | { type: "site"; site: SitePayload }
  | { type: "mode"; edit: boolean }
  | { type: "go"; href: string }
  | { type: "show"; selector: string; /** How much of the page's height is in view, 0–1: on phones the panel covers the rest. */ room: number };

export type FromPage =
  | { type: "ready" }
  | { type: "path"; pathname: string }
  | { type: "text"; path: string; value: string }
  | { type: "select"; target: Target }
  | { type: "list"; op: "up" | "down" | "remove" | "add"; list: string; index: number }
  | { type: "key"; key: "save" | "undo" | "redo" }
  | { type: "note"; text: string };

/* The editor's unsaved version of the site, shown in place of the saved one. */
let shown: SitePayload | null = null;
const listeners = new Set<() => void>();
export const editedSite = {
  get: () => shown,
  set(site: SitePayload) {
    shown = site;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
