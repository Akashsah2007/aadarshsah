import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, Clapperboard, LoaderCircle, Plus, SquarePen, Trash2, X } from "lucide-react";
import Link from "@/components/Link";
import { MediaThumb } from "@/components/media/Media";
import {
  mainWording,
  ON_HOME,
  PARTS,
  projectFields,
  SECTIONS,
  sectionLabel,
  smallWording,
  THEME_PRESETS,
  type FieldDef,
  type ListDef,
  type SectionId,
  type SlotDef,
} from "@/admin/site-parts";
import { changeRows, readText, rowsAt, writeSocial, writeText, type Draft, type Staged } from "@/admin/site-draft";
import { api, ApiError } from "@/lib/api";
import { getCategory } from "@/lib/categories";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS, type Social } from "@/lib/content-types";
import { getAt } from "@/lib/edit";
import type { EditorPayload, SitePayload, VideoInfo } from "@/lib/payloads";
import type { Media, MediaLite, ProjectWithMedia } from "@/lib/types";
import { RefreshContext, useApi } from "@/lib/useApi";
import { AddVideo } from "./AddVideo";
import { MediaManager } from "./MediaManager";
import { MediaUploader } from "./MediaUploader";
import { More } from "./More";

/* The side panel of the visual editor: the same things as on the page, as fields, plus what can't be clicked because it isn't there yet. */

export type View = { kind: "parts" } | { kind: "part"; id: SectionId; at?: string } | { kind: "project"; id: number; at?: string } | { kind: "video" };

/** Changes the draft. `key` groups quick changes to one thing into a single undo step. */
export type Edit = (change: (d: Draft) => Draft, key?: string) => void;

interface Shared {
  draft: Draft;
  /** The site as shown on the page, unsaved changes included. */
  preview: SitePayload;
  /** What's saved in each picture slot. */
  slots: EditorPayload["slots"];
  edit: Edit;
  /** Brings a place on the page into view. */
  show: (selector: string) => void;
  maxMb: number;
}

const marks = (path: string) => `[data-edit="${path}"], [data-pick="${path}"], [data-item="${path}"]`;

export function VisualPanel({
  view,
  open,
  pathname,
  ...shared
}: Shared & {
  view: View;
  open: (view: View) => void;
  pathname: string;
  /** Reloads the site after something that saves by itself. */
  reload: () => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  /** The project whose fields have arrived. */
  const [loaded, setLoaded] = useState(0);
  const at = "at" in view ? view.at : undefined;
  const where = view.kind === "part" ? view.id : view.kind === "project" ? view.id : view.kind;

  // Something was clicked on the page: its field comes into view here, without taking the cursor from the page.
  useEffect(() => {
    const root = body.current;
    if (!root) return;
    if (!at) {
      root.scrollTop = 0;
      return;
    }
    const field = [...root.querySelectorAll<HTMLElement>("[data-at]")].filter((e) => at === e.dataset.at || at.startsWith(`${e.dataset.at}.`)).sort((a, b) => b.dataset.at!.length - a.dataset.at!.length)[0];
    if (!field) return;
    field.closest("details")?.setAttribute("open", "");
    const top = field.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTo({ top: root.scrollTop + top - 24, behavior: "smooth" });
    field.classList.add("is-here");
    const clear = () => field.classList.remove("is-here");
    root.addEventListener("focusin", clear);
    return () => {
      clear();
      root.removeEventListener("focusin", clear);
    };
  }, [at, where, loaded]);

  if (view.kind === "parts") return <PartsList open={open} pathname={pathname} preview={shared.preview} body={body} />;
  const title = view.kind === "part" ? sectionLabel(view.id) : view.kind === "project" ? "Project" : "Add a video";
  return (
    <>
      <div className="v-panel-head">
        <button type="button" className="a-icon-btn" onClick={() => open({ kind: "parts" })} aria-label="All parts" title="All parts">
          <ArrowLeft />
        </button>
        <h2>{title}</h2>
      </div>
      <div className="v-panel-body" ref={body} key={`${view.kind}:${where}`}>
        {view.kind === "part" && <Part id={view.id} {...shared} />}
        {view.kind === "project" && <ProjectPart id={view.id} onLoad={setLoaded} {...shared} />}
        {view.kind === "video" && (
          <>
            <p className="a-hint">This goes on your site as soon as you press the button.</p>
            <AddVideo onAdded={shared.reload} />
          </>
        )}
      </div>
    </>
  );
}

function PartsList({ open, pathname, preview, body }: { open: (v: View) => void; pathname: string; preview: SitePayload; body: React.RefObject<HTMLDivElement | null> }) {
  const slug = pathname.match(/^\/work\/[^/]+\/([^/]+)/)?.[1];
  const project = preview.projects.find((p) => p.slug === slug);
  const here: SectionId[] =
    pathname === "/" ? SECTIONS.slice(0, ON_HOME).map((s) => s.id) : pathname === "/gym" ? ["experience"] : pathname === "/contact" ? ["contact", "faq"] : pathname.startsWith("/work") ? ["projects", "services"] : [];
  const everywhere = SECTIONS.map((s) => s.id).filter((id) => !here.includes(id) && (SECTIONS.findIndex((s) => s.id === id) >= ON_HOME || pathname !== "/"));
  const list = (ids: SectionId[]) => (
    <ul className="v-parts">
      {ids.map((id) => {
        const s = SECTIONS.find((x) => x.id === id)!;
        return (
          <li key={id}>
            <button type="button" onClick={() => open({ kind: "part", id })}>
              <span>
                <strong>{s.label}</strong>
                <small>{s.about}</small>
              </span>
              <ChevronRight aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
  return (
    <div className="v-panel-body" ref={body}>
      <p className="v-start">Click any text on the page to type on it. Click a photo, video or project to change it.</p>
      <div className="v-adds">
        <button type="button" className="a-btn" onClick={() => open({ kind: "video" })}>
          <Clapperboard /> Add a video
        </button>
        <Link href="/admin/projects/new" className="a-btn a-btn--ghost">
          <Plus /> Add a project
        </Link>
      </div>
      <h3 className="v-title">On this page</h3>
      {project && (
        <ul className="v-parts">
          <li>
            <button type="button" onClick={() => open({ kind: "project", id: project.id })}>
              <span>
                <strong>{project.title}</strong>
                <small>This project&apos;s texts, pictures and videos</small>
              </span>
              <ChevronRight aria-hidden="true" />
            </button>
          </li>
        </ul>
      )}
      {list(here)}
      <h3 className="v-title">{pathname === "/" ? "Everywhere" : "The rest of the site"}</h3>
      {list(everywhere)}
    </div>
  );
}

function Part({ id, ...shared }: Shared & { id: SectionId }) {
  const { draft, edit, show } = shared;
  const part = PARTS[id] ?? {};
  const main = mainWording(id);
  const small = smallWording(id);
  const fields = (list: FieldDef[]) => list.map((f) => <Field key={f.path} def={f} {...shared} />);
  return (
    <div className="a-form">
      {part.slots?.map((s) => <Slot key={s.target} def={s} {...shared} />)}
      {/* Top to bottom, as on the page: the opening's buttons come after its words. */}
      {fields(id === "profile" ? [...part.fields!, ...main] : [...main, ...(part.fields ?? [])])}
      {part.lists?.map((l) => <Rows key={l.path} def={l} {...shared} />)}
      {part.socials && <Socials path={part.socials} draft={draft} edit={edit} show={show} />}
      {id === "theme" && <Colours draft={draft} edit={edit} />}
      {id === "work" && (
        <Link href="/admin/projects" className="a-btn a-btn--ghost">
          Reorder or hide projects
        </Link>
      )}
      {small.length > 0 && (
        <More title="Buttons and small labels" note="Empty one to bring back the original.">
          <div className="a-form">{fields(small)}</div>
        </More>
      )}
    </div>
  );
}

function Field({ def, draft, edit, show, saved, project }: Shared & { def: FieldDef; saved?: string; project?: ProjectWithMedia }) {
  const value = readText(draft, def.path, project);
  const props = {
    value,
    maxLength: def.type === "number" ? undefined : def.max,
    placeholder: def.placeholder,
    onFocus: () => show(marks(def.path)),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit((d) => writeText(d, def.path, e.target.value, saved), def.path),
  };
  return (
    <label className="a-field" data-at={def.path}>
      <span>{def.label}</span>
      {def.rows ? <textarea rows={def.rows} {...props} /> : <input type={def.type ?? "text"} min={def.type === "number" ? 0 : undefined} {...props} />}
    </label>
  );
}

/* ---------- Lists ---------- */

function Rows({ def, draft, edit, show }: Shared & { def: ListDef }) {
  const rows = rowsAt(draft, def.path);
  const act = (op: "up" | "down" | "remove" | "add", i: number) => edit((d) => changeRows(d, def, op, i));
  return (
    <fieldset className="v-list" data-at={def.path}>
      <legend>{def.label}</legend>
      {rows.map((row, i) => {
        const at = `${def.path}.${i}`;
        const fields = typeof row === "string" ? [{ path: at, label: "", max: 120 }] : def.item.map((f) => ({ path: `${at}.${f.key}`, label: f.label, max: f.max, rows: f.rows }));
        return (
          <div key={i} className="v-row" data-at={at}>
            <div className="v-row-fields">
              {fields.map((f) => {
                const props = {
                  value: String(getAt(draft.content, f.path) ?? ""),
                  maxLength: f.max,
                  "aria-label": f.label ? undefined : `${def.label} ${i + 1}`,
                  onFocus: () => show(`${marks(f.path)}, [data-item="${at}"]`),
                  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit((d) => writeText(d, f.path, e.target.value), f.path),
                };
                const box = "rows" in f && f.rows ? <textarea rows={f.rows} {...props} /> : <input {...props} />;
                return (
                  <label key={f.path} className="a-field" data-at={f.path}>
                    {f.label && <span>{f.label}</span>}
                    {box}
                  </label>
                );
              })}
            </div>
            <div className="v-row-tools">
              <button type="button" className="a-icon-btn" onClick={() => act("up", i)} disabled={i === 0} aria-label="Move up" title="Move up">
                <ArrowUp />
              </button>
              <button type="button" className="a-icon-btn" onClick={() => act("down", i)} disabled={i === rows.length - 1} aria-label="Move down" title="Move down">
                <ArrowDown />
              </button>
              <button type="button" className="a-icon-btn a-icon-btn--danger" onClick={() => act("remove", i)} aria-label="Remove" title="Remove">
                <X />
              </button>
            </div>
          </div>
        );
      })}
      {rows.length < def.max && (
        <button
          type="button"
          className="a-btn a-btn--ghost a-btn--sm"
          onClick={() => {
            act("add", rows.length - 1);
            show(`[data-item="${def.path}.${rows.length}"]`);
          }}
        >
          <Plus /> {def.add}
        </button>
      )}
    </fieldset>
  );
}

function Socials({ path, draft, edit, show }: { path: string; draft: Draft; edit: Edit; show: (s: string) => void }) {
  const list = getAt(draft.content, path) as Social[];
  return (
    <fieldset className="v-list" data-at={path}>
      <legend>Social links</legend>
      <p className="a-hint">Type a handle (@name) or paste the link. Empty ones don&apos;t show.</p>
      <div className="v-socials">
        {SOCIAL_PLATFORMS.map((p) => (
          <label key={p} className="a-field">
            <span>{SOCIAL_LABELS[p]}</span>
            <input
              value={list.find((s) => s.platform === p)?.url ?? ""}
              maxLength={300}
              placeholder="@name or https://"
              onFocus={() => show(marks(path))}
              onChange={(e) => edit((d) => writeSocial(d, path, p, e.target.value), `${path}.${p}`)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Colours({ draft, edit }: { draft: Draft; edit: Edit }) {
  const { teal, accent } = draft.content.theme;
  const set = (theme: { teal: string; accent: string }, key?: string) => edit((d) => ({ ...d, content: { ...d.content, theme } }), key);
  return (
    <>
      <p className="a-hint">Every colour on the site is mixed from these two.</p>
      <div className="v-colours">
        <label className="a-field">
          <span>Main colour</span>
          <input type="color" value={teal} onChange={(e) => set({ teal: e.target.value, accent }, "theme.teal")} />
        </label>
        <label className="a-field">
          <span>Accent colour</span>
          <input type="color" value={accent} onChange={(e) => set({ teal, accent: e.target.value }, "theme.accent")} />
        </label>
      </div>
      <ul className="v-presets">
        {THEME_PRESETS.map((p) => (
          <li key={p.name}>
            <button type="button" onClick={() => set({ teal: p.teal, accent: p.accent })} aria-pressed={p.teal === teal && p.accent === accent}>
              <span style={{ background: p.teal }} />
              <span style={{ background: p.accent }} />
              {p.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- Pictures and videos ---------- */

/** What the page has in a slot, unsaved changes included. */
function inSlot(preview: SitePayload, target: string): MediaLite | null {
  const { hero, disciplines, ...rest } = preview.slots;
  if (target === "profile") return hero;
  if (target.startsWith("discipline:")) return disciplines[target.slice(11) as keyof typeof disciplines] ?? null;
  return rest[target as keyof typeof rest] ?? null;
}

function Slot({ def, draft, preview, slots, edit, show, maxMb }: Shared & { def: SlotDef }) {
  const { target } = def;
  const media = inSlot(preview, target);
  const waiting = target in draft.slots;
  // Some places borrow the main photo until they have their own; there's nothing to remove then.
  const own = waiting ? draft.slots[target] : slots[target];
  const place = (staged: Staged | null) => {
    edit((d) => ({ ...d, slots: { ...d.slots, [target]: staged } }));
    show(`[data-media="${target}"]`);
  };
  return (
    <section className="v-slot" data-at={`slot:${target}`}>
      <div className="v-slot-head">
        <h3>{def.label}</h3>
        {waiting && <span className="a-badge">Not saved yet</span>}
      </div>
      {media && (
        <button type="button" className="v-slot-media" onClick={() => show(`[data-media="${target}"]`)} aria-label={`Show ${def.label} on the page`}>
          <MediaThumb key={media.src} media={media} preview={false} />
        </button>
      )}
      <p className="a-hint">{def.hint}</p>
      <MediaUploader
        attach={async (m) => {
          const { mime: _mime, size: _size, ...lite } = m;
          place({ upload: m, lite: { ...lite, caption: "" } });
          return { ok: true };
        }}
        imagesOnly={def.imagesOnly}
        multiple={false}
        compact
        label={media ? "Swap it: drop a file here" : def.imagesOnly ? "Drop a photo here" : "Drop a photo or video here"}
        added="is on the page. Press Save to put it live."
        maxMb={maxMb}
      />
      {def.links && <LinkField onFound={(info, url) => place({ url, lite: { kind: "embed", src: info.src, poster: info.poster, thumb: "", width: info.width, height: info.height, duration: 0, alt: "", caption: "" } })} />}
      {own && (
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => place(null)}>
          <Trash2 /> Remove
        </button>
      )}
    </section>
  );
}

function LinkField({ onFound }: { onFound: (info: VideoInfo, url: string) => void }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="v-link"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          onFound(await api<VideoInfo>(`/api/admin/video-info?url=${encodeURIComponent(url.trim())}`), url.trim());
          setUrl("");
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Couldn't check that link. Try again.");
        }
        setBusy(false);
      }}
    >
      <label className={`a-field${error ? " has-error" : ""}`}>
        <span>Or a YouTube / Vimeo link</span>
        <input type="url" value={url} required placeholder="Paste it here" aria-invalid={!!error} onChange={(e) => setUrl(e.target.value)} />
        {error && <em role="alert">{error}</em>}
      </label>
      <button className="a-btn" disabled={busy || !url.trim()}>
        {busy && <LoaderCircle className="spin" />} Use it
      </button>
    </form>
  );
}

/* ---------- A project ---------- */

function ProjectPart({ id, reload, onLoad, ...shared }: Shared & { id: number; reload: () => void; onLoad: (id: number) => void }) {
  const { data, error, reload: again } = useApi<ProjectWithMedia & { deletedMedia?: Media[] }>(`/api/admin/projects/${id}`);
  const ready = !!data;
  useEffect(() => {
    if (ready) onLoad(id);
    return () => onLoad(0);
  }, [ready, id, onLoad]);
  const refresh = () => {
    again();
    reload();
  };
  if (error) return <p className="a-alert a-alert--error">{error.message}</p>;
  if (!data) return <p className="a-hint">Loading…</p>;
  const saved = (path: string) => readText({ ...shared.draft, projects: {} }, path, data);
  return (
    <div className="a-form">
      {projectFields(id, data.category).map((f) => (
        <Field key={f.path} def={f} project={data} saved={saved(f.path)} {...shared} />
      ))}
      <section className="v-slot">
        <h3>Pictures and videos</h3>
        <p className="a-hint">Changes to a project&apos;s files go live straight away.</p>
        <RefreshContext.Provider value={refresh}>
          <MediaManager projectId={id} media={data.media} deleted={data.deletedMedia ?? []} finalLabel={getCategory(data.category)!.finalLabel} maxMb={shared.maxMb} />
        </RefreshContext.Provider>
      </section>
      <Link href={`/admin/projects/${id}`} className="a-btn a-btn--ghost">
        <SquarePen /> Hide, delete or move this project
      </Link>
    </div>
  );
}
