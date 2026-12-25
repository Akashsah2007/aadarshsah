import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { MediaPlayer, MediaThumb, MissingMedia, type MediaLite } from "./Media";
import { useAutoplay } from "./useAutoplay";
import { useRetry } from "./useRetry";
import type { ProjectCardData } from "@/lib/cards";
import { ratioOf } from "@/lib/format";
import { ed, projectMark } from "@/lib/edit";

/*
 * Justified "contact sheet": every row shares one height and each item is as
 * wide as its own aspect ratio, so 9:16 reels, 1:1 posts and 2.39:1 frames sit
 * together without cropping. On phones it becomes a two-column masonry.
 */

function ratioFor(media: MediaLite | null): number {
  return (media && ratioOf(media.width, media.height)) || 4 / 3;
}

export function ProjectSheetCard({ project, index, priority }: { project: ProjectCardData; index: number; priority?: boolean }) {
  const [r, setR] = useState(() => ratioFor(project.cover));
  return (
    <article className="sheet-item" style={{ "--r": r, "--d": index % 4 } as React.CSSProperties} data-reveal {...projectMark(project.id)}>
      <Link href={project.href} className="sheet-link">
        {project.cover ? (
          <MediaThumb media={project.cover} onRatio={setR} priority={priority} />
        ) : (
          <div className="frame thumb thumb-missing" style={{ "--r": r } as React.CSSProperties} />
        )}
        <div className="sheet-caption">
          <p className="sheet-meta">
            <span>{project.categoryLabel}</span>
          </p>
          <h3 className="sheet-title" {...ed(`project.${project.id}.title`)}>{project.title}</h3>
          {project.type && <p className="sheet-type" {...ed(`project.${project.id}.type`)}>{project.type}</p>}
        </div>
      </Link>
    </article>
  );
}

export function ContactSheet({
  projects,
  className = "",
  priorityCount = 0,
}: {
  projects: ProjectCardData[];
  className?: string;
  priorityCount?: number;
}) {
  return (
    <div className={`sheet ${className}`}>
      {projects.map((p, i) => (
        <ProjectSheetCard key={p.id} project={p} index={i} priority={i < priorityCount} />
      ))}
    </div>
  );
}

/* Plain media sheet for project galleries; stills open in an in-page viewer. */
export function MediaSheet({ items }: { items: MediaLite[] }) {
  const stills = items.filter((m) => m.kind === "image");
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="sheet sheet--gallery">
      {items.map((m, i) => (
        <GalleryItem key={`${m.src}-${i}`} media={m} index={i} onOpen={() => setOpen(stills.indexOf(m))} />
      ))}
      {open !== null && stills[open] && <Lightbox items={stills} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

/* Full-size viewer: the still fits the screen whole; arrows/←→ step through, Esc closes. */
function Lightbox({ items, index, onIndex, onClose }: { items: MediaLite[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const m = items[index];
  const step = (d: number) => onIndex((index + d + items.length) % items.length);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={m.alt || "Image"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <figure className="lightbox-figure">
        <img src={m.src} alt={m.alt} />
        {(m.caption || items.length > 1) && (
          <figcaption>
            {m.caption}
            {items.length > 1 && <span className="lightbox-count">{`${index + 1} / ${items.length}`}</span>}
          </figcaption>
        )}
      </figure>
      {items.length > 1 && (
        <>
          <button type="button" className="lightbox-nav lightbox-nav--prev" aria-label="Previous image" onClick={() => step(-1)}>
            <ArrowLeft />
          </button>
          <button type="button" className="lightbox-nav lightbox-nav--next" aria-label="Next image" onClick={() => step(1)}>
            <ArrowRight />
          </button>
        </>
      )}
      <button type="button" className="lightbox-close" aria-label="Close" onClick={onClose} autoFocus>
        <X />
      </button>
    </dialog>
  );
}

function GalleryVideo({ media, ratio }: { media: MediaLite; ratio: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const { failed, onError: retry } = useRetry();
  useAutoplay(ref, { enabled: !failed });
  if (failed) {
    // A video this browser can't play still shows its own frame.
    return (
      <div className="frame thumb" style={{ "--r": ratio } as React.CSSProperties}>
        {media.poster ? <img src={media.poster} alt={media.alt} loading="lazy" decoding="async" /> : <MissingMedia />}
      </div>
    );
  }
  return (
    <video
      ref={ref}
      className="gallery-video"
      style={{ aspectRatio: String(ratio) }}
      src={media.src}
      poster={media.poster || undefined}
      controls
      muted
      loop
      playsInline
      // Nothing downloads until it's scrolled to (then it autoplays), so a gallery of clips doesn't fetch them all at once.
      preload="none"
      aria-label={media.alt}
      onError={retry}
    />
  );
}

function GalleryItem({ media, index, onOpen }: { media: MediaLite; index: number; onOpen: () => void }) {
  const [r, setR] = useState(() => ratioFor(media));
  const content = <MediaThumb media={media} onRatio={setR} preview={false} />;
  return (
    <figure className="sheet-item" style={{ "--r": r, "--d": index % 4 } as React.CSSProperties} data-reveal>
      {media.kind === "image" ? (
        <button type="button" onClick={onOpen} className="sheet-link sheet-link--button" aria-label={`View ${media.alt || "image"} full size`}>
          {content}
        </button>
      ) : media.kind === "video" ? (
        <GalleryVideo media={media} ratio={r} />
      ) : (
        <MediaPlayer media={media} maxHeight="100vh" showOpenLink={false} />
      )}
      {media.caption && <figcaption className="sheet-type">{media.caption}</figcaption>}
    </figure>
  );
}
