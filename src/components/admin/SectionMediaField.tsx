import { Trash2 } from "lucide-react";
import type { Media } from "@/lib/types";
import { formatDuration, ratioLabel } from "@/lib/format";
import { setSectionEmbed, setSectionMedia, updateMediaAction, useSubmit } from "@/admin/actions";
import { toast } from "@/admin/feedback";
import { api } from "@/lib/api";
import { useRefresh } from "@/lib/useApi";
import { MediaThumb } from "@/components/media/Media";
import { MediaUploader } from "./MediaUploader";
import { EmbedForm } from "./EmbedForm";

/* Undo for a section's picture: puts the previous one back. */
function undoTo(target: string, previous: number | null | undefined, refresh: () => void) {
  if (!previous) return undefined;
  return {
    label: "Undo",
    run: () =>
      api(`/api/admin/sections/${encodeURIComponent(target)}/restore`, { body: { id: previous } })
        .then(() => toast("Previous version back on the site."), () => toast("Couldn't undo.", "error"))
        .finally(refresh),
  };
}

/* One media slot on the site: shows what's there, lets you upload or link a replacement, or remove it — all undoable. */
export function SectionMediaField({
  target,
  media,
  label,
  hint,
  maxMb,
  imagesOnly = false,
  allowEmbed = true,
}: {
  target: string;
  media: Media | null;
  label: string;
  hint: string;
  maxMb: number;
  imagesOnly?: boolean;
  allowEmbed?: boolean;
}) {
  const refresh = useRefresh();
  const facts = media
    ? [
        media.kind === "embed" ? "Video link" : media.kind === "video" ? "Video" : "Image",
        ratioLabel(media.width, media.height),
        formatDuration(media.duration),
      ].filter(Boolean)
    : [];

  return (
    <div className="a-slot">
      <div className="a-slot-preview">{media ? <MediaThumb media={media} preview /> : <span>Empty</span>}</div>
      <div className="a-slot-body">
        <h3 className="a-subhead">{label}</h3>
        <p className="a-hint">{hint}</p>
        {media && <p className="a-media-facts">{facts.join(" · ")}</p>}
        {media && media.kind !== "embed" && <AltText key={media.id} media={media} />}
        <MediaUploader
          attach={async (m) => {
            const res = await setSectionMedia(target, m);
            if (res.ok && (res as { previous?: number }).previous) {
              toast("Replaced on the site.", "ok", undoTo(target, (res as { previous?: number }).previous, refresh));
            }
            return res;
          }}
          imagesOnly={imagesOnly}
          multiple={false}
          label={media ? "Replace — drop a file here" : imagesOnly ? "Drop a photo here" : "Drop a photo or video here"}
          maxMb={maxMb}
        />
        {allowEmbed && <EmbedForm action={setSectionEmbed.bind(null, target)} compact />}
        {media && (
          <button
            type="button"
            className="a-btn a-btn--ghost a-btn--sm"
            data-clean
            onClick={async () => {
              try {
                const res = await api<{ previous?: number }>(`/api/admin/sections/${encodeURIComponent(target)}/media`, { method: "DELETE" });
                toast("Removed from the site.", "ok", undoTo(target, res.previous, refresh));
              } catch {
                toast("Couldn't remove it.", "error");
              }
              refresh();
            }}
          >
            <Trash2 /> Remove
          </button>
        )}
      </div>
    </div>
  );
}

/* The description screen readers announce for this picture. */
function AltText({ media }: { media: Media }) {
  const { onSubmit, pending, dirty, formProps } = useSubmit<{ ok?: boolean; message?: string }>(
    async (_prev, fd) => {
      try {
        await updateMediaAction(fd);
        return { ok: true };
      } catch {
        return { message: "Couldn't save the description." };
      }
    },
    {},
    "Description saved."
  );
  return (
    <form onSubmit={onSubmit} className="a-alt" {...formProps}>
      <input type="hidden" name="id" value={media.id} />
      <input type="hidden" name="caption" value={media.caption} />
      <label className="a-field a-field--grow">
        <span>
          Description <small>— read aloud by screen readers</small>
        </span>
        <input name="alt" defaultValue={media.alt} maxLength={300} placeholder="e.g. Aadarsh filming at golden hour" />
      </label>
      <button className="a-btn a-btn--sm" disabled={pending || !dirty}>
        Save
      </button>
    </form>
  );
}
