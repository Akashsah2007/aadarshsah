import { useState } from "react";
import { ArrowDown, ArrowUp, Crown, GripVertical, RefreshCw, Trash2, X } from "lucide-react";
import type { Media } from "@/lib/types";
import { formatBytes, formatDuration, ratioLabel } from "@/lib/format";
import { MediaThumb } from "@/components/media/Media";
import {
  addEmbed,
  addProjectMedia,
  deleteMediaWithUndo,
  moveMediaAction,
  reorderGallery,
  setPrimaryMediaAction,
  updateMediaAction,
  useAdminAction,
  useSubmit,
} from "@/admin/actions";
import { toast } from "@/admin/feedback";
import { useRefresh } from "@/lib/useApi";
import { api } from "@/lib/api";
import { MediaUploader } from "./MediaUploader";
import { EmbedForm } from "./EmbedForm";
import { SubmitButton } from "./ConfirmButton";

export function MediaManager({
  projectId,
  media,
  deleted = [],
  finalLabel,
  maxMb,
}: {
  projectId: number;
  media: Media[];
  deleted?: Media[];
  finalLabel: string;
  maxMb: number;
}) {
  const refresh = useRefresh();
  const primary = media.find((m) => m.slot === "primary") ?? null;
  const gallery = media.filter((m) => m !== primary);
  const [replacing, setReplacing] = useState(false);
  // Drag-and-drop shows the new order immediately, then saves it.
  const [draft, setDraft] = useState<{ base: Media[]; ids: number[] } | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const ids = draft && draft.base === media ? draft.ids : gallery.map((m) => m.id);
  const byId = new Map(gallery.map((m) => [m.id, m]));
  const ordered = ids.map((id) => byId.get(id)).filter((m): m is Media => !!m);

  const saveOrder = async (next: number[]) => {
    setDraft({ base: media, ids: next });
    try {
      await reorderGallery(projectId, next);
      toast("Gallery order saved.");
    } catch {
      toast("Couldn't save the new order.", "error");
      setDraft(null);
    }
    refresh();
  };

  const dragOver = (overId: number) => {
    if (dragging == null || dragging === overId) return;
    const next = ids.filter((x) => x !== dragging);
    next.splice(next.indexOf(overId) + (ids.indexOf(dragging) < ids.indexOf(overId) ? 1 : 0), 0, dragging);
    setDraft({ base: media, ids: next });
  };

  return (
    <div className="a-media">
      <p className="a-instant">Uploads, order and deletions here apply to the site straight away — no need to press Save.</p>
      <section>
        <div className="a-subhead-row">
          <h3 className="a-subhead">{finalLabel}</h3>
          {primary && (
            <button type="button" className="a-btn a-btn--sm a-btn--ghost" data-clean onClick={() => setReplacing((r) => !r)} aria-expanded={replacing}>
              {replacing ? (
                <>
                  <X /> Cancel
                </>
              ) : (
                <>
                  <RefreshCw /> Replace
                </>
              )}
            </button>
          )}
        </div>
        <p className="a-hint">The complete piece shown at the top of the project page, at its original aspect ratio.</p>
        {primary && replacing && (
          <div className="a-replace">
            <MediaUploader
              attach={async (m) => {
                const res = await addProjectMedia(projectId, "primary", m, true);
                if (res.ok) setReplacing(false);
                return res;
              }}
              multiple={false}
              compact
              label={`Drop the new ${finalLabel.toLowerCase()}`}
              maxMb={maxMb}
            />
            <EmbedForm
              action={async (prev, fd) => {
                const res = await addEmbed(projectId, prev, fd, { slot: "primary", replace: true });
                if (res.ok) setReplacing(false);
                return res;
              }}
            />
          </div>
        )}
        {primary ? (
          <MediaItem m={primary} isPrimary />
        ) : (
          <>
            <MediaUploader attach={addProjectMedia.bind(null, projectId, "primary")} multiple={false} label={`Upload the ${finalLabel.toLowerCase()}`} maxMb={maxMb} />
            <EmbedForm action={(prev, fd) => addEmbed(projectId, prev, fd, { slot: "primary" })} />
          </>
        )}
      </section>

      <section>
        <h3 className="a-subhead">Gallery, stills &amp; process</h3>
        <p className="a-hint">
          Extra frames, alternate cuts, behind-the-scenes or design variations.{ordered.length > 1 && " Drag the handle to change the order."}
        </p>
        {ordered.length > 0 && (
          <ul className="a-media-list">
            {ordered.map((m, i) => (
              <li
                key={m.id}
                className={dragging === m.id ? "is-dragging" : undefined}
                onDragOver={(e) => {
                  e.preventDefault();
                  dragOver(m.id);
                }}
                onDrop={(e) => e.preventDefault()}
              >
                <MediaItem
                  m={m}
                  first={i === 0}
                  last={i === ordered.length - 1}
                  drag={
                    ordered.length > 1
                      ? {
                          onStart: () => setDragging(m.id),
                          onEnd: () => {
                            setDragging(null);
                            if (draft && draft.base === media) void saveOrder(draft.ids);
                          },
                        }
                      : undefined
                  }
                />
              </li>
            ))}
          </ul>
        )}
        <MediaUploader attach={addProjectMedia.bind(null, projectId, "gallery")} maxMb={maxMb} />
        <EmbedForm action={(prev, fd) => addEmbed(projectId, prev, fd, { slot: "gallery" })} />
      </section>

      {deleted.length > 0 && (
        <section className="a-deleted">
          <h3 className="a-subhead">Recently deleted</h3>
          <p className="a-hint">Kept for a day in case you change your mind.</p>
          <ul>
            {deleted.map((m) => (
              <li key={m.id}>
                <span className="a-deleted-thumb">{m.thumb || m.poster ? <img src={m.thumb || m.poster} alt="" /> : m.kind}</span>
                <span className="a-deleted-name">{m.alt || m.kind}</span>
                <button
                  type="button"
                  className="a-btn a-btn--sm a-btn--ghost"
                  data-clean
                  onClick={() =>
                    api(`/api/admin/media/${m.id}/restore`, { body: {} })
                      .then(() => toast("File restored."), () => toast("Couldn't restore the file.", "error"))
                      .finally(refresh)
                  }
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* Alt text and caption: keeps what you typed if saving fails, and counts as unsaved until saved. */
function MediaTextForm({ m }: { m: Media }) {
  const { onSubmit, pending, dirty, formProps } = useSubmit<{ ok?: boolean; message?: string }>(
    async (_prev, fd) => {
      try {
        await updateMediaAction(fd);
        return { ok: true };
      } catch {
        return { message: "Couldn't save the text — try again." };
      }
    },
    {},
    "Text saved."
  );
  return (
    <form onSubmit={onSubmit} className="a-media-text" {...formProps}>
      <input type="hidden" name="id" value={m.id} />
      <label className="a-field">
        <span>
          Alt text <small>— describes it for people using screen readers</small>
        </span>
        <input name="alt" defaultValue={m.alt} maxLength={300} />
      </label>
      <label className="a-field">
        <span>Caption</span>
        <input name="caption" defaultValue={m.caption} maxLength={300} placeholder="Optional" />
      </label>
      <button className="a-btn a-btn--sm" disabled={pending || !dirty}>
        {dirty ? "Save text" : "Saved"}
      </button>
    </form>
  );
}

function MediaItem({
  m,
  isPrimary,
  first,
  last,
  drag,
}: {
  m: Media;
  isPrimary?: boolean;
  first?: boolean;
  last?: boolean;
  drag?: { onStart: () => void; onEnd: () => void };
}) {
  const facts = [
    m.kind === "embed" ? (m.src.includes("vimeo") ? "Vimeo" : "YouTube") : m.kind === "video" ? "Video" : "Image",
    m.width ? `${m.width}×${m.height}` : "size detected on site",
    ratioLabel(m.width, m.height),
    formatDuration(m.duration),
    formatBytes(m.size),
  ].filter(Boolean);
  const act = useAdminAction();
  const refresh = useRefresh();
  const [armed, setArmed] = useState(false);

  return (
    <div
      className={`a-media-item${isPrimary ? " is-primary" : ""}`}
      draggable={!!drag && armed}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        drag?.onStart();
      }}
      onDragEnd={() => {
        setArmed(false);
        drag?.onEnd();
      }}
    >
      <div className="a-media-preview">
        {drag && (
          <span className="a-grip a-grip--media" title="Drag to reorder" aria-hidden="true" onPointerDown={() => setArmed(true)} onPointerUp={() => setArmed(false)}>
            <GripVertical />
          </span>
        )}
        <MediaThumb media={{ ...m, alt: m.alt }} preview />
      </div>
      <div className="a-media-body">
        <p className="a-media-facts">
          {isPrimary && <span className="a-badge a-badge--teal">Final work</span>} {facts.join(" · ")}
        </p>
        {/* Text fields fold away so long galleries stay scannable; missing alt text is flagged. */}
        <details className="a-media-details" open={isPrimary || undefined}>
          <summary>
            {m.alt ? <>Alt text: <em>{m.alt}</em></> : <span className="a-badge a-badge--warn">Add alt text</span>}
            {m.caption && <small> · has caption</small>}
          </summary>
          <MediaTextForm m={m} />
        </details>
        <div className="a-media-actions">
          {!isPrimary && (
            <>
              <form action={act(setPrimaryMediaAction, "Now the final work.")}>
                <input type="hidden" name="id" value={m.id} />
                <SubmitButton className="a-btn a-btn--sm a-btn--ghost">
                  <Crown /> Make final work
                </SubmitButton>
              </form>
              {!first && (
                <form action={act(moveMediaAction)}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="dir" value="-1" />
                  <SubmitButton className="a-icon-btn" title="Move up">
                    <ArrowUp />
                  </SubmitButton>
                </form>
              )}
              {!last && (
                <form action={act(moveMediaAction)}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="dir" value="1" />
                  <SubmitButton className="a-icon-btn" title="Move down">
                    <ArrowDown />
                  </SubmitButton>
                </form>
              )}
            </>
          )}
          {/* No "are you sure?" — the toast offers Undo instead. */}
          <button
            type="button"
            className="a-icon-btn a-icon-btn--danger"
            title="Delete media"
            aria-label="Delete media"
            data-clean
            onClick={() => deleteMediaWithUndo(m.id, refresh).catch(() => toast("Couldn't delete the file.", "error"))}
          >
            <Trash2 />
          </button>
        </div>
      </div>
    </div>
  );
}
