import { useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Eye, EyeOff, GripVertical, Pencil, Plus, RotateCcw, Search, Star, Trash2, Users } from "lucide-react";
import Link from "@/components/Link";
import { ConfirmButton, SubmitButton } from "@/components/admin/ConfirmButton";
import { deleteProjectWithUndo, purgeProject, reorderProjects, restoreProject, toggleProjectFlag, useAdminAction } from "@/admin/actions";
import { confirmDialog, toast } from "@/admin/feedback";
import { CATEGORIES, getCategory, isCategory } from "@/lib/categories";
import { projectHref } from "@/lib/cards";
import { formatDate, ratioLabel } from "@/lib/format";
import type { Project } from "@/lib/types";
import { RefreshContext, useApi, useRefresh } from "@/lib/useApi";
import { AdminError, AdminLoading, useAdminTitle } from "./AdminLayout";

export default function ProjectsAdmin() {
  const [params] = useSearchParams();
  return params.get("trash") ? <ProjectsTrash /> : <ProjectsList />;
}

/* Deleted projects wait here for 30 days. */
function ProjectsTrash() {
  useAdminTitle("Trash · Projects");
  const { data, error, reload } = useApi<(Project & { deletedAt: number })[]>("/api/admin/projects?trash=1");
  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done);
    } catch {
      toast("That didn't work — try again.", "error");
    }
    reload();
  };
  return (
    <>
      <header className="a-head">
        <div>
          <Link href="/admin/projects" className="a-back">
            <ArrowLeft /> Projects
          </Link>
          <h1>Trash</h1>
          <p className="a-muted">Deleted projects stay here for 30 days, then they and their files are removed for good.</p>
        </div>
      </header>
      {error ? (
        <AdminError message={error.message} />
      ) : !data ? (
        <AdminLoading />
      ) : data.length === 0 ? (
        <div className="a-card a-empty-card">
          <p>The trash is empty.</p>
        </div>
      ) : (
        <ul className="a-card a-trash">
          {data.map((p) => (
            <li key={p.id}>
              <span>
                <strong>{p.title}</strong>
                <small>
                  {getCategory(p.category)?.label} · deleted {formatDate(new Date(p.deletedAt).toISOString())}
                </small>
              </span>
              <span className="a-trash-actions">
                <button type="button" className="a-btn a-btn--sm" onClick={() => run(() => restoreProject(p.id), `“${p.title}” restored.`)}>
                  <RotateCcw /> Restore
                </button>
                <button
                  type="button"
                  className="a-btn a-btn--sm a-btn--danger"
                  onClick={async () => {
                    const ok = await confirmDialog({
                      title: `Delete “${p.title}” forever?`,
                      message: "Its uploaded files are removed from the server. This can't be undone.",
                      confirmLabel: "Delete forever",
                      danger: true,
                    });
                    if (ok) await run(() => purgeProject(p.id), "Deleted for good.");
                  }}
                >
                  Delete forever
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ProjectsList() {
  useAdminTitle("Projects");
  const [params] = useSearchParams();
  const category = params.get("category") ?? "";
  const filter = isCategory(category) ? category : undefined;
  const { data: projects, error, reload } = useApi<Project[]>(`/api/admin/projects${filter ? `?category=${filter}` : ""}`);
  const [query, setQuery] = useState("");
  // While a drag or move is being saved, show the new order straight away.
  const [draft, setDraft] = useState<{ base: Project[]; ids: number[] } | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const q = query.trim().toLowerCase();
  const canReorder = !filter && !q;
  const ids = projects ? (draft && draft.base === projects ? draft.ids : projects.map((p) => p.id)) : [];
  const byId = new Map(projects?.map((p) => [p.id, p]));
  const rows = ids
    .map((id) => byId.get(id)!)
    .filter((p) => p && (!q || `${p.title} ${p.type} ${p.client} ${p.year}`.toLowerCase().includes(q)));

  const commit = async (next: number[]) => {
    if (!projects) return;
    setDraft({ base: projects, ids: next });
    try {
      await reorderProjects(next);
      toast("Order saved — the site shows projects in this order.");
    } catch {
      toast("Couldn't save the new order. Try again.", "error");
      setDraft(null);
    }
    reload();
  };

  const move = (id: number, dir: -1 | 1) => {
    const next = [...ids];
    const i = next.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    void commit(next);
  };

  const dragOver = (overId: number) => {
    if (dragging == null || dragging === overId || !projects) return;
    const next = ids.filter((x) => x !== dragging);
    const at = next.indexOf(overId) + (ids.indexOf(dragging) < ids.indexOf(overId) ? 1 : 0);
    next.splice(at, 0, dragging);
    setDraft({ base: projects, ids: next });
  };

  return (
    <RefreshContext.Provider value={reload}>
      <header className="a-head">
        <div>
          <p className="a-eyebrow">Projects</p>
          <h1>Your work</h1>
        </div>
        <Link href={`/admin/projects/new${filter ? `?category=${filter}` : ""}`} className="a-btn a-btn--primary">
          <Plus /> New project
        </Link>
      </header>

      <div className="a-toolbar">
        <nav className="a-tabs" aria-label="Filter by category">
          <Link href="/admin/projects" aria-current={!filter ? "page" : undefined}>
            All
          </Link>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/admin/projects?category=${c.slug}`} aria-current={filter === c.slug ? "page" : undefined}>
              {c.label}
            </Link>
          ))}
          <Link href="/admin/projects?trash=1" className="a-tab-trash">
            <Trash2 /> Trash
          </Link>
        </nav>
        <label className="a-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Search projects</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" />
        </label>
      </div>

      {error ? (
        <AdminError message={error.message} />
      ) : !projects ? (
        <AdminLoading />
      ) : projects.length === 0 ? (
        <div className="a-card a-empty-card">
          <p>No projects here yet. Add one, upload the final video or design, then publish it when it's ready.</p>
          <Link href={`/admin/projects/new${filter ? `?category=${filter}` : ""}`} className="a-btn a-btn--primary">
            <Plus /> Add your first project
          </Link>
        </div>
      ) : rows.length === 0 ? (
        <div className="a-card a-empty-card">
          <p>Nothing matches “{query}”.</p>
          <button type="button" className="a-btn a-btn--ghost" onClick={() => setQuery("")}>
            Clear search
          </button>
        </div>
      ) : (
        <div className="a-card a-card--flush">
          <table className="a-table a-table--cards">
            <thead>
              <tr>
                {canReorder && (
                  <th scope="col">
                    <span className="sr-only">Order</span>
                  </th>
                )}
                <th scope="col">Work</th>
                <th scope="col">Category</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => (
                <ProjectRowAdmin
                  key={p.id}
                  p={p}
                  order={
                    canReorder
                      ? {
                          first: i === 0,
                          last: i === rows.length - 1,
                          dragging: dragging === p.id,
                          move: (dir) => move(p.id, dir),
                          onDragStart: () => setDragging(p.id),
                          onDragOver: () => dragOver(p.id),
                          onDragEnd: () => {
                            setDragging(null);
                            if (draft && draft.base === projects) void commit(draft.ids);
                          },
                        }
                      : undefined
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="a-hint">
        {canReorder
          ? "The site shows projects in this order. Drag the handle, or use the arrows, to rearrange."
          : "Switch to All (and clear the search) to rearrange the order."}
      </p>
    </RefreshContext.Provider>
  );
}

interface RowOrder {
  first: boolean;
  last: boolean;
  dragging: boolean;
  move: (dir: -1 | 1) => void;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragEnd: () => void;
}

function ProjectRowAdmin({ p, order }: { p: Project; order?: RowOrder }) {
  const act = useAdminAction();
  const [armed, setArmed] = useState(false);
  const still = p.cover?.poster || (p.cover?.kind === "image" ? p.cover.src : "");

  const refresh = useRefresh();
  const flag = (name: "published" | "featured" | "collab", on: boolean, title: string, done: string, icon: React.ReactNode, lit = false) => (
    <form
      action={
        name === "published" && on
          ? // Unpublishing is one click, so it comes with an Undo.
            async (fd) => {
              try {
                await toggleProjectFlag(fd);
                toast(`“${p.title}” is now a draft.`, "ok", {
                  label: "Undo",
                  run: () => {
                    const again = new FormData();
                    again.set("id", String(p.id));
                    again.set("flag", "published");
                    again.set("value", "1");
                    toggleProjectFlag(again).then(refresh, () => toast("Couldn't republish.", "error"));
                  },
                });
              } catch {
                toast("Couldn't unpublish.", "error");
              }
              refresh();
            }
          : act(toggleProjectFlag, done)
      }
    >
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="flag" value={name} />
      <input type="hidden" name="value" value={on ? "0" : "1"} />
      <SubmitButton className={`a-icon-btn${lit ? " is-on" : ""}`} title={title}>
        {icon}
      </SubmitButton>
    </form>
  );

  return (
    <tr
      className={order?.dragging ? "is-dragging" : undefined}
      draggable={!!order && armed}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        order?.onDragStart();
      }}
      onDragOver={(e) => {
        if (!order) return;
        e.preventDefault();
        order.onDragOver();
      }}
      onDrop={(e) => e.preventDefault()}
      onDragEnd={() => {
        setArmed(false);
        order?.onDragEnd();
      }}
    >
      {order && (
        <td className="a-cell-order">
          <span
            className="a-grip"
            title="Drag to reorder"
            aria-hidden="true"
            onPointerDown={() => setArmed(true)}
            onPointerUp={() => setArmed(false)}
          >
            <GripVertical />
          </span>
          <button type="button" className="a-icon-btn a-icon-btn--xs" disabled={order.first} onClick={() => order.move(-1)} aria-label={`Move ${p.title} up`}>
            <ArrowUp />
          </button>
          <button type="button" className="a-icon-btn a-icon-btn--xs" disabled={order.last} onClick={() => order.move(1)} aria-label={`Move ${p.title} down`}>
            <ArrowDown />
          </button>
        </td>
      )}
      <td className="a-cell-main">
        <Link href={`/admin/projects/${p.id}`} className="a-proj" draggable={false}>
          <span className="a-proj-thumb">
            {still ? <img src={still} alt="" loading="lazy" draggable={false} /> : <span>{p.cover?.kind === "video" ? "Video" : "No media"}</span>}
          </span>
          <span>
            <strong>{p.title}</strong>
            <small>{[p.type, p.year, p.cover ? ratioLabel(p.cover.width, p.cover.height) : ""].filter(Boolean).join(" · ")}</small>
          </span>
        </Link>
      </td>
      <td data-label="Category">{getCategory(p.category)?.label}</td>
      <td>
        <span className="a-badges">
          <span className={`a-badge ${p.published ? "a-badge--ok" : ""}`}>{p.published ? "Published" : "Draft"}</span>
          {p.featured && <span className="a-badge a-badge--teal">Featured</span>}
          {p.collab && <span className="a-badge">Gym collab</span>}
          {p.isSample && <span className="a-badge a-badge--warn">Sample</span>}
          {!p.cover && <span className="a-badge a-badge--warn">Needs media</span>}
        </span>
      </td>
      <td className="a-nowrap" data-label="Updated">
        {formatDate(p.updatedAt)}
      </td>
      <td className="a-cell-actions">
        <div className="a-row-actions">
          {flag("published", p.published, p.published ? "Unpublish" : "Publish", p.published ? "Moved to drafts." : "Published — it's live.", p.published ? <EyeOff /> : <Eye />)}
          {flag("featured", p.featured, p.featured ? "Remove from featured" : "Feature on home page", p.featured ? "No longer featured." : "Featured on the home page.", <Star />, p.featured)}
          {flag("collab", p.collab, p.collab ? "Remove from gym collaboration" : "Add to gym collaboration", "Updated.", <Users />, p.collab)}
          <Link href={`/admin/projects/${p.id}`} className="a-icon-btn" title="Edit" aria-label="Edit" draggable={false}>
            <Pencil />
          </Link>
          {p.published && (
            <a href={projectHref(p)} target="_blank" rel="noopener" className="a-icon-btn" title="View on site" aria-label="View on site" draggable={false}>
              <ExternalLink />
            </a>
          )}
          <form
            action={async () => {
              try {
                await deleteProjectWithUndo(p.id, p.title, refresh);
              } catch {
                toast("Couldn't delete the project.", "error");
              }
            }}
          >
            <ConfirmButton
              className="a-icon-btn a-icon-btn--danger"
              title="Delete"
              message={`Delete “${p.title}”?`}
              detail="It's taken off the site straight away. You can undo for a few seconds; after that it stays in the trash for 30 days."
            >
              <Trash2 />
            </ConfirmButton>
          </form>
        </div>
      </td>
    </tr>
  );
}
