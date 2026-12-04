import { useEffect, useRef } from "react";
import Link from "@/components/Link";
import { MissingMedia } from "./Media";
import { useRetry } from "./useRetry";
import type { ProjectCardData } from "@/lib/cards";
import { SHORT_LABELS } from "@/lib/categories";
import { ratioOf } from "@/lib/format";

/*
 * A moving loop of work: videos, edits, motion and designs in one continuous
 * line (or column). Every card keeps its own aspect ratio — only the height
 * (or width) is shared — so nothing is cropped. Video work shows its still frame
 * (the strip's movement is the motion). It's a single CSS transform: it pauses on hover, focus and
 * off-screen, and under reduced motion the line becomes a swipeable strip.
 */
export function WorkLoop({
  projects,
  axis = "x",
  reverse = false,
  label,
  className = "",
}: {
  projects: ProjectCardData[];
  axis?: "x" | "y";
  reverse?: boolean;
  label: string;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const items = projects.filter((p) => p.cover);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("is-idle", !e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, [items.length]);

  if (items.length === 0) return null;
  // Enough cards per half that the line always overflows, however little work there is.
  const reps = Math.max(1, Math.ceil(8 / items.length));
  const half = Array.from({ length: reps }, () => items).flat();
  const seconds = Math.max(28, half.length * (axis === "x" ? 6 : 8));

  return (
    <div
      ref={root}
      className={`loop loop--${axis}${reverse ? " loop--reverse" : ""} ${className}`.trim()}
      style={{ "--loop-dur": `${seconds}s` } as React.CSSProperties}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <div className="loop-track">
        {[0, 1].map((copy) => (
          <ul key={copy} className="loop-set" aria-hidden={copy === 1 || undefined}>
            {half.map((p, i) => (
              <li key={`${p.id}-${i}`}>
                <LoopCard project={p} hidden={copy === 1} />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function LoopCard({ project, hidden }: { project: ProjectCardData; hidden: boolean }) {
  const cover = project.cover!;
  const ratio = Math.min(2.4, Math.max(0.5, ratioOf(cover.width, cover.height) ?? 4 / 3));
  const { attempt, failed, onError: retry } = useRetry();
  // Stills only: the strip repeats every card to fill the loop, and one video per copy would mean
  // dozens of full-size players at once — phones run out of decoders and everything crawls.
  const still = cover.thumb || cover.poster || (cover.kind === "image" ? cover.src : "");

  return (
    <div className="loop-card" style={{ "--r": ratio } as React.CSSProperties}>
      <Link href={project.href} tabIndex={hidden ? -1 : undefined} aria-label={`${project.title} — ${project.categoryLabel}`}>
        {failed ? (
          <MissingMedia compact />
        ) : still ? (
          <img key={attempt} src={still} alt="" loading="lazy" decoding="async" draggable={false} onError={retry} />
        ) : (
          <span className="loop-empty" aria-hidden="true" />
        )}
        <span className="loop-caption">
          <small>{SHORT_LABELS[project.category]}</small>
          <strong>{project.title}</strong>
        </span>
      </Link>
    </div>
  );
}
