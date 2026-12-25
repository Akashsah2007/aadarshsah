import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowDown, ArrowUp, ArrowUpRight, ImageUp, Palette, PenLine, Pencil, Plus, Trash2 } from "lucide-react";
import { describe, listAt } from "@/admin/site-parts";
import { editedSite, getAt, setAt, type FromPage, type Target, type ToPage } from "@/lib/edit";
import { paragraphs } from "@/lib/format";
import type { SitePayload } from "@/lib/payloads";
import "@/styles/editor-layer.css";

/*
 * The part of the visual editor that lives inside the page being edited (see lib/edit.ts): outlines what
 * the pointer is on, lets you type straight onto the text, and tells the editor around it what changed.
 * It draws on top of the page and never alters its layout.
 */

const tell = (m: FromPage) => window.parent.postMessage(m, location.origin);

const MARKED = "[data-edit], [data-pick], [data-media], [data-project], [data-item]";
/** Controls that keep working while editing: opening things, switching tabs, playing the reel. */
const LIVE =
  '.menu-toggle, .work-tabs button[aria-pressed="false"], .faq-item:not([data-open]) button, .faq-icon, .reel-controls button, .enquiry-more:not([open]) summary';
/** Headings whose words can be coloured with *asterisks*. */
const COLOURED = /^(copy\.(?!seo|formDone)\w+Title|showreel\.title|about\.title|faq\.title|experience\.workTitle)$/;

/* ---------- Text on the page ⇄ text as stored ---------- */

function storedText(site: SitePayload, path: string): string {
  const m = path.match(/^project\.(\d+)\.(.+)$/);
  let value: unknown;
  if (m) {
    const id = Number(m[1]);
    const open = site.project?.project.id === id ? site.project.project : undefined;
    value = getAt(open, m[2]) ?? getAt(site.projects.find((p) => p.id === id), m[2]);
  } else value = getAt(site.content, path);
  return Array.isArray(value) ? value.join(", ") : value === undefined || value === null ? "" : String(value);
}

/** The new text everywhere it appears, without waiting for the editor to send the page back. */
function withText(site: SitePayload, path: string, value: string): SitePayload {
  if (path.startsWith("project.")) return site;
  return { ...site, content: setAt(site.content, path, value) };
}

const coloured = (text: string) => {
  const span = document.createElement("span");
  span.className = "text-teal";
  span.textContent = text;
  return span;
};

function nodesFor(text: string, path: string, multi: boolean): Node[] {
  if (multi) {
    const parts = paragraphs(text);
    return (parts.length ? parts : [""]).map((p) => {
      const el = document.createElement("p");
      if (p) el.textContent = p;
      else el.append(document.createElement("br"));
      return el;
    });
  }
  if (!COLOURED.test(path)) return [document.createTextNode(text)];
  return text
    .split("*")
    .map((part, i) => (i % 2 ? coloured(part) : document.createTextNode(part)))
    .filter((n) => n.textContent);
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.nodeValue ?? "").replace(/\u00a0/g, " ");
  if (node instanceof HTMLBRElement) return "\n";
  const text = [...node.childNodes].map(inline).join("");
  return node instanceof HTMLElement && node.classList.contains("text-teal") && text ? `*${text}*` : text;
}

function textFrom(el: HTMLElement, multi: boolean): string {
  if (!multi) return [...el.childNodes].map(inline).join("").replace(/\s*\n\s*/g, " ").replace(/\*\*/g, "");
  const out: string[] = [];
  let loose = "";
  for (const n of el.childNodes) {
    if (n instanceof HTMLElement && /^(P|DIV)$/.test(n.tagName)) {
      if (loose) out.push(loose);
      loose = "";
      out.push(inline(n).replace(/\n$/, ""));
    } else loose += inline(n);
  }
  if (loose) out.push(loose);
  return out.join("\n\n");
}

/* ---------- The layer ---------- */

interface Typing {
  el: HTMLElement;
  path: string;
  multi: boolean;
  original: ChildNode[];
}

const attr = (el: Element | null, name: string) => el?.getAttribute(name) ?? "";

function targetOf(el: Element): Target | null {
  const field = attr(el, "data-edit") || attr(el, "data-pick");
  if (field) return { kind: "field", path: field };
  if (el.hasAttribute("data-media")) return { kind: "media", target: attr(el, "data-media") };
  if (el.hasAttribute("data-project")) return { kind: "project", id: Number(attr(el, "data-project")) };
  return el.hasAttribute("data-item") ? { kind: "field", path: attr(el, "data-item") } : null;
}

/** What the little label over an element says. */
function nameOf(el: Element): { icon: typeof Pencil; text: string } {
  const path = attr(el, "data-edit") || attr(el, "data-pick") || (el.hasAttribute("data-media") || el.hasAttribute("data-project") ? "" : attr(el, "data-item"));
  if (path) return { icon: PenLine, text: path.endsWith(".socials") ? "Social links" : describe(path).label };
  if (el.hasAttribute("data-media")) return { icon: ImageUp, text: "Change picture or video" };
  return { icon: Pencil, text: "Edit this project" };
}

function pageLink(el: Element): string {
  const a = el.closest("a[href]");
  const href = attr(a, "href");
  return href.startsWith("/") && !href.startsWith("//") ? href : "";
}

const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

export default function EditLayer() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [edit, setEdit] = useState(true);
  const [hovered, setHovered] = useState<Element | null>(null);
  const [selected, setSelected] = useState<Element | null>(null);
  const [typingPath, setTypingPath] = useState("");
  const typing = useRef<Typing | null>(null);
  /** The editor's latest version, held back while you type so the page doesn't redraw under the cursor. */
  const waiting = useRef<SitePayload | null>(null);
  /** Found again once the page has redrawn (after a row moves, or a page opens). */
  const wanted = useRef("");
  const hoverBox = useRef<HTMLDivElement>(null);
  const selectBox = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);

  const finish = useCallback(() => {
    const t = typing.current;
    if (!t) return;
    typing.current = null;
    const value = textFrom(t.el, t.multi).trim();
    t.el.removeAttribute("contenteditable");
    // React drew the original nodes and will update those.
    t.el.replaceChildren(...t.original);
    setTypingPath("");
    const latest = waiting.current ?? editedSite.get();
    waiting.current = null;
    // An emptied text may fall back to its original wording: the editor's version decides.
    if (latest) editedSite.set(value ? withText(latest, t.path, value) : latest);
  }, []);

  const start = useCallback(
    (el: HTMLElement, x: number, y: number) => {
      finish();
      const site = editedSite.get();
      if (!site) return;
      const path = attr(el, "data-edit");
      const multi = el.hasAttribute("data-edit-multi");
      typing.current = { el, path, multi, original: [...el.childNodes] };
      el.replaceChildren(...nodesFor(storedText(site, path), path, multi));
      el.contentEditable = "true";
      document.execCommand("defaultParagraphSeparator", false, "p");
      el.focus({ preventScroll: true });
      const range = document.caretRangeFromPoint?.(x, y);
      const selection = getSelection();
      if (range && el.contains(range.startContainer)) {
        selection?.removeAllRanges();
        selection?.addRange(range);
      } else {
        selection?.selectAllChildren(el);
        selection?.collapseToEnd();
      }
      setTypingPath(path);
    },
    [finish]
  );

  const changed = useCallback(() => {
    const t = typing.current;
    if (t) tell({ type: "text", path: t.path, value: textFrom(t.el, t.multi) });
  }, []);

  const room = useRef(1);
  const show = useCallback((selector: string) => {
    const find = () => [...document.querySelectorAll<HTMLElement>(selector)].find((e) => !layer.current?.contains(e) && visible(e));
    let el = find();
    // An answer that's folded away opens first.
    const folded = el ?? document.querySelector<HTMLElement>(selector);
    const item = folded?.closest(".faq-item:not([data-open])");
    if (item && folded?.closest(".faq-panel")) {
      item.querySelector("button")?.click();
      el = folded!;
    }
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const height = innerHeight * room.current;
    if (r.top < 80 || r.bottom > height - 20) {
      if (r.height > height * 0.7) el.scrollIntoView({ block: "start", behavior: "smooth" });
      else window.scrollBy({ top: r.top - Math.max(80, (height - r.height) / 2), behavior: "smooth" });
    }
    setSelected(el.matches(MARKED) ? el : null);
    return true;
  }, []);

  /* Talking with the editor. */
  useEffect(() => {
    const onMessage = (e: MessageEvent<ToPage>) => {
      if (e.source !== window.parent || e.origin !== location.origin) return;
      const m = e.data;
      if (m.type === "site") {
        const { teal, accent } = m.site.content.theme;
        document.documentElement.style.setProperty("--brand-base", teal);
        document.documentElement.style.setProperty("--accent-base", accent);
        if (typing.current) waiting.current = m.site;
        else editedSite.set(m.site);
      } else if (m.type === "mode") {
        finish();
        setSelected(null);
        setHovered(null);
        setEdit(m.edit);
      } else if (m.type === "show") {
        finish();
        room.current = m.room;
        if (!show(m.selector)) wanted.current = m.selector;
      } else if (m.type === "go") {
        finish();
        const [path, hash] = m.href.split("#");
        if (path !== location.pathname) {
          setSelected(null);
          navigate(m.href);
        }
        if (hash) wanted.current = `#${CSS.escape(hash)}`;
      }
    };
    window.addEventListener("message", onMessage);
    tell({ type: "ready" });
    return () => window.removeEventListener("message", onMessage);
  }, [finish, navigate, show]);

  useEffect(() => tell({ type: "path", pathname }), [pathname]);

  /* The enquiry form never sends from here. */
  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      tell({ type: "note", text: "This is the editor, so the form isn't sent." });
    };
    window.addEventListener("submit", onSubmit, true);
    return () => window.removeEventListener("submit", onSubmit, true);
  }, []);

  /* Pointer and keyboard while editing. */
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("ve-on", edit);
    const onKeyAlways = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey)) return;
      if (key === "s") {
        e.preventDefault();
        finish();
        tell({ type: "key", key: "save" });
      } else if (!typing.current && (key === "z" || key === "y")) {
        e.preventDefault();
        tell({ type: "key", key: key === "y" || e.shiftKey ? "redo" : "undo" });
      }
    };
    window.addEventListener("keydown", onKeyAlways, true);
    if (!edit) return () => window.removeEventListener("keydown", onKeyAlways, true);

    const own = (e: Event) => !!layer.current?.contains(e.target as Node);
    const hit = (e: Event) => (e.target instanceof Element ? e.target.closest(MARKED) : null);

    const onMove = (e: PointerEvent) => {
      if (own(e) || e.pointerType === "touch") return;
      setHovered(typing.current?.el.contains(e.target as Node) ? null : hit(e));
    };
    const onLeave = () => setHovered(null);
    const onClick = (e: MouseEvent) => {
      if (own(e)) return;
      const el = e.target as Element;
      if (el.closest(LIVE)) {
        finish();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (typing.current?.el.contains(el)) return;
      const found = hit(e);
      if (!found) {
        finish();
        setSelected(null);
        return;
      }
      setSelected(found);
      setHovered(null);
      if (found.hasAttribute("data-edit")) start(found as HTMLElement, e.clientX, e.clientY);
      else finish();
      const target = targetOf(found);
      if (target) tell({ type: "select", target });
    };
    const onBlur = (e: FocusEvent) => {
      if (typing.current && e.target === typing.current.el) finish();
    };
    const onKey = (e: KeyboardEvent) => {
      const t = typing.current;
      if (!t || e.isComposing) return;
      if (e.key === "Escape" || (e.key === "Enter" && !t.multi)) {
        e.preventDefault();
        t.el.blur();
        finish();
      } else if (e.key === " " && t.el.closest("button, summary, a")) {
        // Inside a button the space bar would press it.
        e.preventDefault();
        document.execCommand("insertText", false, " ");
      }
      e.stopPropagation();
    };
    const onBefore = (e: InputEvent) => {
      const t = typing.current;
      if (!t) return;
      if (e.inputType.startsWith("format") || (!t.multi && /^insert(Paragraph|LineBreak)$/.test(e.inputType))) return e.preventDefault();
      const added = (e.data ?? "").length;
      const { max } = describe(t.path);
      if (added && textFrom(t.el, t.multi).length - String(getSelection() ?? "").length + added > max) {
        e.preventDefault();
        tell({ type: "note", text: `That's as long as this text can be (${max} characters).` });
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const t = typing.current;
      if (!t) return;
      e.preventDefault();
      const text = e.clipboardData?.getData("text/plain") ?? "";
      const { max } = describe(t.path);
      const room = max - textFrom(t.el, t.multi).length + String(getSelection() ?? "").length;
      document.execCommand("insertText", false, (t.multi ? text.replace(/\r/g, "") : text.replace(/\s+/g, " ")).slice(0, Math.max(0, room)));
    };
    const onDrop = (e: DragEvent) => e.preventDefault();

    window.addEventListener("pointermove", onMove, true);
    root.addEventListener("pointerleave", onLeave);
    window.addEventListener("click", onClick, true);
    window.addEventListener("blur", onBlur, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("beforeinput", onBefore, true);
    window.addEventListener("input", changed, true);
    window.addEventListener("paste", onPaste, true);
    window.addEventListener("dragover", onDrop, true);
    window.addEventListener("drop", onDrop, true);
    return () => {
      window.removeEventListener("keydown", onKeyAlways, true);
      window.removeEventListener("pointermove", onMove, true);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("blur", onBlur, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("beforeinput", onBefore, true);
      window.removeEventListener("input", changed, true);
      window.removeEventListener("paste", onPaste, true);
      window.removeEventListener("dragover", onDrop, true);
      window.removeEventListener("drop", onDrop, true);
    };
  }, [edit, changed, finish, start]);

  /* The outlines follow what they're on: the page scrolls, and the strips of work never stop. */
  useEffect(() => {
    let id = 0;
    const place = (box: HTMLDivElement | null, el: Element | null) => {
      if (!box) return;
      const r = el?.isConnected ? el.getBoundingClientRect() : null;
      const on = !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
      box.style.visibility = on ? "visible" : "hidden";
      if (!on) return;
      const pad = el!.hasAttribute("data-edit") || el!.hasAttribute("data-pick") ? 6 : 0;
      box.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`;
      box.style.width = `${r.width + pad * 2}px`;
      box.style.height = `${r.height + pad * 2}px`;
      box.toggleAttribute("data-below", r.top < 130);
      box.toggleAttribute("data-left", r.left <= innerWidth / 2);
    };
    const tick = () => {
      if (wanted.current && show(wanted.current)) wanted.current = "";
      place(hoverBox.current, hovered === selected ? null : hovered);
      place(selectBox.current, selected);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [hovered, selected, show]);

  const item = selected?.closest("[data-item]");
  const itemPath = attr(item ?? null, "data-item");
  const list = itemPath ? listAt(itemPath) : undefined;
  const index = Number(itemPath.split(".").pop());
  const count = list ? ((getAt(editedSite.get()?.content, list.path) as unknown[] | undefined)?.length ?? 0) : 0;
  const act = (op: "up" | "down" | "remove" | "add") => {
    if (!list) return;
    finish();
    tell({ type: "list", op, list: list.path, index });
    const next = op === "up" ? index - 1 : op === "down" ? index + 1 : op === "add" ? index + 1 : -1;
    setSelected(null);
    if (next >= 0) window.setTimeout(() => (wanted.current = `[data-item="${list.path}.${next}"]`), 80);
  };
  const colour = () => {
    const t = typing.current;
    const selection = getSelection();
    if (!t || !selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    const inside = (range.commonAncestorContainer instanceof Element ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement)?.closest(".text-teal");
    if (inside && t.el.contains(inside)) inside.replaceWith(document.createTextNode(inside.textContent ?? ""));
    else if (!range.collapsed && t.el.contains(range.commonAncestorContainer)) {
      const span = coloured(range.toString());
      range.deleteContents();
      range.insertNode(span);
      t.el.querySelectorAll(".text-teal").forEach((s) => !s.textContent && s.remove());
      selection.selectAllChildren(span);
    } else return tell({ type: "note", text: "Select the words you want coloured first." });
    changed();
  };

  if (!edit) return null;
  const hoverName = hovered && nameOf(hovered);
  const name = selected && nameOf(selected);
  const href = selected ? pageLink(selected) : "";
  return (
    // Pressing a button here must not take the cursor out of the text.
    <div ref={layer} className="ve-layer" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      <div ref={hoverBox} className="ve-box ve-box--hover" aria-hidden="true">
        {hoverName && (
          <span className="ve-tag">
            <hoverName.icon /> {hoverName.text}
          </span>
        )}
      </div>
      <div ref={selectBox} className={`ve-box ve-box--on${typingPath ? " is-typing" : ""}`}>
        {name && (
          <div className="ve-bar" role="toolbar" aria-label={name.text}>
            <span className="ve-name">
              <name.icon aria-hidden="true" /> {name.text}
            </span>
            {COLOURED.test(typingPath) && (
              <button type="button" onClick={colour} title="Colour the selected words">
                <Palette aria-hidden="true" /> Colour
              </button>
            )}
            {list && (
              <>
                <button type="button" onClick={() => act("up")} disabled={index === 0} title="Move back" aria-label="Move back">
                  <ArrowUp />
                </button>
                <button type="button" onClick={() => act("down")} disabled={index >= count - 1} title="Move forward" aria-label="Move forward">
                  <ArrowDown />
                </button>
                <button type="button" onClick={() => act("add")} disabled={count >= list.max} title={list.add} aria-label={list.add}>
                  <Plus />
                </button>
                <button type="button" onClick={() => act("remove")} title="Remove" aria-label="Remove">
                  <Trash2 />
                </button>
              </>
            )}
            {href && !href.includes("#") && href !== pathname && (
              <button type="button" onClick={() => (finish(), setSelected(null), navigate(href))} title="Open this page">
                Open <ArrowUpRight aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
