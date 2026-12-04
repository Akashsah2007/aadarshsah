import Link from "@/components/Link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ProjectCardData } from "@/lib/cards";
import { orientation, ratioOf } from "@/lib/format";
import { MediaBadges, MediaThumb } from "@/components/media/Media";

/* Editorial row for category pages: media at native ratio, text alongside, sides alternate. */
export function ProjectRow({ project, index }: { project: ProjectCardData; index: number }) {
  const [r, setR] = useState(() => (project.cover && ratioOf(project.cover.width, project.cover.height)) || 4 / 3);
  const shape = orientation(r, 1);

  return (
    <article className={`prow prow--${shape}${index % 2 ? " prow--flip" : ""}`} style={{ "--r": r } as React.CSSProperties} data-reveal>
      <Link href={project.href} className="prow-media" tabIndex={-1} aria-hidden="true">
        {project.cover ? <MediaThumb media={project.cover} onRatio={setR} priority={index < 2} /> : <div className="frame thumb thumb-missing" />}
      </Link>
      <div className="prow-text">
        <p className="prow-index t-display" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </p>
        <p className="meta prow-meta">
          {[project.type, project.year].filter(Boolean).join(" · ")}
        </p>
        <h2 className="h-project">
          <Link href={project.href}>{project.title}</Link>
        </h2>
        {project.summary && <p className="prow-summary">{project.summary}</p>}
        <dl className="prow-facts">
          {project.role && (
            <div>
              <dt>Role</dt>
              <dd>{project.role}</dd>
            </div>
          )}
          {project.software.length > 0 && (
            <div>
              <dt>Tools</dt>
              <dd>{project.software.join(", ")}</dd>
            </div>
          )}
        </dl>
        <div className="prow-foot">
          <Link href={project.href} className="link-arrow">
            View project <ArrowRight />
          </Link>
          {project.cover && <MediaBadges media={project.cover} />}
        </div>
      </div>
    </article>
  );
}
