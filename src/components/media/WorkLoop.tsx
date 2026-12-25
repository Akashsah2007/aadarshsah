import { useEffect, useRef } from "react";
import Link from "@/components/Link";
import { MissingMedia } from "./Media";
import { useRetry } from "./useRetry";
import type { ProjectCardData } from "@/lib/cards";
import { SHORT_TEXT } from "@/lib/categories";
import { ratioOf } from "@/lib/format";
import { useCopy } from "@/site/SiteData";
import { projectMark } from "@/lib/edit";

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
  // Enough cards per half that the line always overflows, however little work there is and however narrow it is.
  const width = items.reduce((sum, p) => sum + cardRatio(p), 0);
  const reps = Math.max(1, Math.ceil(8 / items.length), axis === "x" ? Math.ceil(8 / width) : 1);
  const half = Array.from({ length: reps }, () => items).flat();
  // Timed by the line's length, so narrow reels and wide videos slide at the same pace.
  const seconds = Math.max(28, axis === "x" ? width * reps * 4.5 : half.length * 8);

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

const cardRatio = ({ cover }: ProjectCardData) => Math.min(2.4, Math.max(0.5, (cover && ratioOf(cover.width, cover.height)) ?? 4 / 3));

function LoopCard({ project, hidden }: { project: ProjectCardData; hidden: boolean }) {
  const cover = project.cover!;
  const copy = useCopy();
  const ratio = cardRatio(project);
  const { attempt, failed, onError: retry } = useRetry();
  // Stills only: the strip repeats every card to fill the loop, and one video per copy would mean
  // dozens of full-size players at once — phones run out of decoders and everything crawls.
  const still = cover.thumb || cover.poster || (cover.kind === "image" ? cover.src : "");

  return (
    <div className="loop-card" style={{ "--r": ratio } as React.CSSProperties} {...projectMark(project.id)}>
      <Link href={project.href} tabIndex={hidden ? -1 : undefined} aria-label={`${project.title} — ${project.categoryLabel}`}>
        {failed ? (
          <MissingMedia compact />
        ) : still ? (
          <img key={attempt} src={still} alt="" loading="lazy" decoding="async" draggable={false} onError={retry} />
        ) : (
          <span className="loop-empty" aria-hidden="true" />
        )}
        <span className="loop-caption">
          <small>{copy[SHORT_TEXT[project.category]]}</small>
          <strong>{project.title}</strong>
        </span>
      </Link>
    </div>
  );
}
