import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowLeft, Check, Eye, LoaderCircle, Monitor, PanelRight, PenLine, Redo2, Smartphone, Tablet, Undo2, X } from "lucide-react";
import Link from "@/components/Link";
import { VisualPanel, type Edit, type View } from "@/components/admin/VisualPanel";
import { confirmDialog, toast, useDirtyForm } from "@/admin/feedback";
import { changeRows, countChanges, previewOf, readText, rebase, saveDraft, startDraft, writeText, type Draft, type SaveResult } from "@/admin/site-draft";
import { isSection, listAt, sectionOf, sectionOfSlot, SECTIONS, type SectionId } from "@/admin/site-parts";
import { api } from "@/lib/api";
import { CATEGORIES, disciplineName } from "@/lib/categories";
import type { FromPage, Target, ToPage } from "@/lib/edit";
import { GYM_PATH } from "@/lib/gym";
import type { EditorPayload } from "@/lib/payloads";
import { AdminError, useAdmin, useAdminTitle } from "./AdminLayout";
import "@/styles/visual-editor.css";

/*
 * Edit on the page: the real site in a frame, at a real screen width, with a panel of fields beside it.
 * The frame is the same code visitors run, drawn from the unsaved draft (admin/site-draft.ts); the
 * clicking and typing inside it is site/EditLayer.tsx. Nothing is live until Save.
 */

const DEVICES = [
  { id: "desktop", label: "Computer", icon: Monitor, width: 1280 },
  { id: "tablet", label: "Tablet", icon: Tablet, width: 820 },
  { id: "phone", label: "Phone", icon: Smartphone, width: 390 },
] as const;
type Device = (typeof DEVICES)[number]["id"];

/** Where each part starts on the home page. */
const ON_PAGE: Partial<Record<SectionId, string>> = {
  profile: ".hero",
  showreel: "#showreel",
  services: "#expertise",
  work: "#work",
  experience: "#experience",
  about: "#about",
  tools: "#tools",
  faq: "#faq",
  contact: "#contact",
};

/** Whether a part can be seen on the page that's open. */
function shownOn(id: SectionId, pathname: string): boolean {
  if (id === "menu" || id === "seo" || id === "theme") return true;
  if (pathname === "/") return id in ON_PAGE;
  if (pathname === GYM_PATH) return id === "experience";
  if (pathname === "/contact") return id === "contact" || id === "faq";
  return id === "projects" || id === "services";
}

/* ---------- The draft, with undo ---------- */

interface History {
  base: EditorPayload | null;
  now: Draft | null;
  past: Draft[];
  future: Draft[];
  /** What the last change was to, so typing one text is one undo step. */
  key?: string;
}
type Step =
  | { do: "edit"; change: (d: Draft) => Draft; key?: string }
  | { do: "undo" | "redo" | "discard" }
  | { do: "load"; fresh: EditorPayload; sent?: Draft; done?: SaveResult["done"] };

function step(h: History, a: Step): History {
  if (a.do === "load") {
    if (!h.base || !h.now) return { base: a.fresh, now: startDraft(a.fresh), past: [], future: [] };
    const over = (d: Draft) => rebase(h.base!, a.fresh, a.sent ?? d, d, a.done);
    // After a save there's nothing to step back to: earlier steps were made on top of what's now live.
    return { base: a.fresh, now: over(h.now), past: a.sent ? [] : h.past.map(over), future: a.sent ? [] : h.future.map(over) };
  }
  if (!h.now || !h.base) return h;
  if (a.do === "discard") return { ...h, now: startDraft(h.base), past: [...h.past, h.now], future: [], key: undefined };
  if (a.do === "edit") {
    const next = a.change(h.now);
    if (next === h.now) return h;
    const grouped = !!a.key && a.key === h.key;
    return { ...h, now: next, past: grouped ? h.past : [...h.past.slice(-99), h.now], future: [], key: a.key };
  }
  const from = a.do === "undo" ? h.past : h.future;
  const to = from.at(-1);
  if (!to) return h;
  const rest = from.slice(0, -1);
  return a.do === "undo" ? { ...h, now: to, past: rest, future: [...h.future, h.now], key: undefined } : { ...h, now: to, past: [...h.past, h.now], future: rest, key: undefined };
}

export default function VisualEditor() {
  useAdminTitle("Edit on the page");
  const { me } = useAdmin();
  const [params] = useSearchParams();
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [h, dispatch] = useReducer(step, { base: null, now: null, past: [], future: [] });
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [pathname, setPathname] = useState("/");
  const [device, setDevice] = useState<Device>(() => (window.innerWidth < 720 ? "phone" : "desktop"));
  const [editing, setEditing] = useState(true);
  const [saving, setSaving] = useState(false);
  const asked = params.get("section") ?? "";
  const [view, setView] = useState<View>(() => (isSection(asked) ? { kind: "part", id: asked } : { kind: "parts" }));
  /** On small screens the panel slides over the page. */
  const [panel, setPanel] = useState(false);
  const { markDirty, markClean } = useDirtyForm();

  const send = useCallback((m: ToPage) => frame.current?.contentWindow?.postMessage(m, location.origin), []);
  const side = useRef<HTMLElement>(null);
  const show = useCallback(
    (selector: string) => {
      const page = frame.current?.getBoundingClientRect();
      const cover = side.current?.getBoundingClientRect();
      const sheet = !!page && !!cover && cover.left <= page.left && cover.top < window.innerHeight;
      send({ type: "show", selector, room: sheet ? Math.max(0.2, (cover.top - page.top) / page.height) : 1 });
    },
    [send]
  );
  const edit: Edit = useCallback((change, key) => dispatch({ do: "edit", change, key }), []);

  /* The saved site, fetched fresh; a project's page brings that project along. */
  const page = useRef("/");
  const fromPanel = useRef(false);
  const load = useCallback(async (extra?: { sent: Draft; done: SaveResult["done"] }) => {
    const fresh = await api<EditorPayload>(`/api/admin/site?page=${encodeURIComponent(page.current)}`);
    dispatch({ do: "load", fresh, ...extra });
  }, []);
  const reload = useCallback(() => void load().catch(() => toast("Couldn't refresh the page. Check your connection.", "error")), [load]);
  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Couldn't load the site."));
  }, [load]);

  const { base, now } = h;
  const preview = useMemo(() => (base && now ? previewOf(base, now) : null), [base, now]);
  const changes = useMemo(() => (base && now ? countChanges(base, now) : 0), [base, now]);
  useEffect(() => {
    if (changes) markDirty();
    else markClean();
  }, [changes, markDirty, markClean]);
  useEffect(() => {
    if (ready && preview) send({ type: "site", site: preview });
  }, [ready, preview, send]);

  /* Saving */
  const save = useCallback(async () => {
    if (saving || !base || !now) return;
    if (!changes) return toast("Nothing to save.", "info");
    setSaving(true);
    try {
      const res = await saveDraft(base, now);
      await load({ sent: now, done: res.done });
      if (!res.problems.length) toast("Saved. It's live on your site now.");
      else {
        const [first] = res.problems;
        toast(first.message, "error");
        const id = first.at.startsWith("slot:") ? sectionOfSlot(first.at.slice(5)) : first.at.startsWith("project.") ? null : (sectionOf(first.at) ?? (isSection(first.at) ? first.at : null));
        if (id) setView({ kind: "part", id, at: first.at });
        else if (first.at.startsWith("project.")) setView({ kind: "project", id: Number(first.at.split(".")[1]) });
        setPanel(true);
      }
    } catch {
      toast("Couldn't reach the server. Your changes are still here; try again.", "error");
    }
    setSaving(false);
  }, [saving, base, now, changes, load]);

  const select = useCallback((target: Target) => {
    if (target.kind === "project") setView({ kind: "project", id: target.id });
    else if (target.kind === "media") setView({ kind: "part", id: sectionOfSlot(target.target), at: `slot:${target.target}` });
    else if (target.path.startsWith("project.")) setView({ kind: "project", id: Number(target.path.split(".")[1]), at: target.path });
    else {
      const id = sectionOf(target.path);
      if (id) setView({ kind: "part", id, at: target.path });
    }
  }, []);

  /* What the page reports */
  useEffect(() => {
    const onMessage = (e: MessageEvent<FromPage>) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== location.origin) return;
      const m = e.data;
      if (m.type === "ready") {
        setReady(true);
        // A page that loads again (after a crash or an update) gets the draft again.
        if (preview) send({ type: "site", site: preview });
        if (!editing) send({ type: "mode", edit: false });
      } else if (m.type === "path") {
        setPathname(m.pathname);
        if (m.pathname !== page.current) {
          // The panel follows the page, unless it's the panel that opened it.
          const project = preview?.projects.find((p) => p.href === m.pathname);
          if (!fromPanel.current) setView(project ? { kind: "project", id: project.id } : { kind: "parts" });
          fromPanel.current = false;
        }
        const wasProject = /^\/work\/[^/]+\/./.test(page.current);
        page.current = m.pathname;
        if (/^\/work\/[^/]+\/./.test(m.pathname) || wasProject) reload();
      } else if (m.type === "text") {
        edit((d) => writeText(d, m.path, m.value, m.path.startsWith("project.") && base ? readText(startDraft(base), m.path, savedProject(base, m.path)) : undefined), m.path);
      } else if (m.type === "select") {
        select(m.target);
        if (m.target.kind !== "field") setPanel(true);
      } else if (m.type === "list") {
        const def = listAt(m.list);
        if (def) edit((d) => changeRows(d, def, m.op, m.index));
      } else if (m.type === "note") toast(m.text, "info");
      else if (m.key === "save") void save();
      else dispatch({ do: m.key });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [preview, editing, base, edit, reload, save, select, send]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      const field = (document.activeElement as HTMLElement | null)?.matches("input, textarea");
      // A file's own description form in the panel saves itself.
      if (key === "s" && !document.activeElement?.closest("form")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        void save();
      } else if (!field && (key === "z" || key === "y")) {
        e.preventDefault();
        dispatch({ do: key === "y" || e.shiftKey ? "redo" : "undo" });
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [save]);

  const setMode = (on: boolean) => {
    setEditing(on);
    send({ type: "mode", edit: on });
  };

  const go = (href: string) => send({ type: "go", href });

  const open = (next: View) => {
    setView(next);
    if (next.kind === "project") show(`[data-project="${next.id}"]`);
    if (next.kind !== "part") return;
    const spot = ON_PAGE[next.id];
    if (!shownOn(next.id, pathname)) {
      fromPanel.current = true;
      go(SECTIONS.find((s) => s.id === next.id)!.live);
    } else if (spot && (pathname === "/" || next.id === "faq")) show(spot);
  };

  /* The page keeps its real width and is scaled down to fit, so it looks exactly as it does on that screen. */
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const size = DEVICES.find((d) => d.id === device)!;
  const width = device === "desktop" ? Math.max(size.width, room.w) : size.width;
  const scale = room.w ? Math.min(1, room.w / width) : 1;

  if (error) return <AdminError message={error} />;
  const waiting = !preview || !ready;
  return (
    <div className="v-editor" data-panel={panel ? "open" : undefined}>
      <header className="v-top">
        <Link href="/admin/content" className="a-btn a-btn--ghost v-back" aria-label="Back to Edit site">
          <ArrowLeft /> <span>Edit site</span>
        </Link>
        <label className="v-page">
          <span className="sr-only">Page</span>
          <select value={pathname} onChange={(e) => go(e.target.value)}>
            <option value="/">Home page</option>
            <option value="/work">All work</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={`/work/${c.slug}`}>
                {preview ? disciplineName(preview.content.services, c.slug) : c.label}
              </option>
            ))}
            <option value={GYM_PATH}>{preview?.content.experience.navLabel ?? "Gym"}</option>
            <option value="/contact">Contact</option>
            {preview && (
              <optgroup label="Projects">
                {preview.projects.map((p) => (
                  <option key={p.id} value={p.href}>
                    {p.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <div className="v-switch" role="group" aria-label="Screen size">
          {DEVICES.map((d) => (
            <button key={d.id} type="button" aria-pressed={device === d.id} onClick={() => setDevice(d.id)} aria-label={d.label} title={d.label}>
              <d.icon />
            </button>
          ))}
        </div>
        <div className="v-switch v-switch--words" role="group" aria-label="Mode">
          <button type="button" aria-pressed={editing} onClick={() => setMode(true)}>
            <PenLine /> <span>Edit</span>
          </button>
          <button type="button" aria-pressed={!editing} onClick={() => setMode(false)} title="Use the page like a visitor">
            <Eye /> <span>Try it</span>
          </button>
        </div>
        <div className="v-end">
          <button type="button" className="a-icon-btn" onClick={() => dispatch({ do: "undo" })} disabled={!h.past.length} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 />
          </button>
          <button type="button" className="a-icon-btn" onClick={() => dispatch({ do: "redo" })} disabled={!h.future.length} aria-label="Redo" title="Redo (Ctrl+Y)">
            <Redo2 />
          </button>
          <span className="v-status" aria-live="polite">
            {saving ? "Saving…" : changes ? "Not saved yet" : waiting ? "" : "All saved"}
          </span>
          {changes > 0 && !saving && (
            <button
              type="button"
              className="a-btn a-btn--ghost v-discard"
              onClick={async () => {
                if (await confirmDialog({ title: "Throw away your changes?", message: "The page goes back to what's live now.", confirmLabel: "Throw away", danger: true })) dispatch({ do: "discard" });
              }}
            >
              Discard
            </button>
          )}
          <button type="button" className="a-btn a-btn--primary" onClick={() => void save()} disabled={saving || !changes}>
            {saving ? <LoaderCircle className="spin" /> : <Check />} Save
          </button>
          <button type="button" className="a-icon-btn v-panel-toggle" onClick={() => setPanel((p) => !p)} aria-expanded={panel} aria-label={panel ? "Close the panel" : "Open the panel"}>
            {panel ? <X /> : <PanelRight />}
          </button>
        </div>
      </header>

      <div className="v-stage" data-device={device}>
        <div className="v-room" ref={stage}>
          <div className="v-canvas" style={{ width: width * scale }}>
            <iframe
              ref={frame}
              data-site-editor=""
              src="/"
              title="Your site"
              style={{ width, height: room.h / scale, transform: `scale(${scale})` }}
            />
          </div>
          {waiting && (
            <p className="v-loading" role="status">
              <LoaderCircle className="spin" /> Opening your site…
            </p>
          )}
        </div>
      </div>

      <aside className="v-panel" ref={side} aria-label="What you can change">
        {base && preview && now && <VisualPanel slots={base.slots} view={view} open={open} pathname={pathname} draft={now} preview={preview} edit={edit} show={show} maxMb={me.maxUploadMb} reload={reload} />}
      </aside>
    </div>
  );
}

/** The project a "project.12.title" path belongs to, as last saved. */
function savedProject(base: EditorPayload, path: string) {
  const id = Number(path.split(".")[1]);
  const open = base.site.project?.project;
  return open?.id === id ? open : base.site.projects.find((p) => p.id === id);
}
