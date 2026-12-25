import Link from "@/components/Link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ProjectCardData } from "@/lib/cards";
import { orientation, ratioOf } from "@/lib/format";
import { useCopy } from "@/site/SiteData";
import { MediaThumb } from "@/components/media/Media";
import { ed, pick, projectMark } from "@/lib/edit";
import { T } from "@/components/site/T";

/* Editorial row for category pages: media at native ratio, text alongside, sides alternate. */
export function ProjectRow({ project, index }: { project: ProjectCardData; index: number }) {
  const [r, setR] = useState(() => (project.cover && ratioOf(project.cover.width, project.cover.height)) || 4 / 3);
  const shape = orientation(r, 1);
  const copy = useCopy();
  const at = `project.${project.id}`;

  return (
    <article className={`prow prow--${shape}${index % 2 ? " prow--flip" : ""}`} style={{ "--r": r } as React.CSSProperties} data-reveal {...projectMark(project.id)}>
      <Link href={project.href} className="prow-media" tabIndex={-1} aria-hidden="true">
        {project.cover ? <MediaThumb media={project.cover} onRatio={setR} priority={index < 2} /> : <div className="frame thumb thumb-missing" />}
      </Link>
      <div className="prow-text">
        <p className="meta prow-meta" {...pick(`${at}.type`)}>
          {[project.type, project.year].filter(Boolean).join(" · ")}
        </p>
        <h2 className="h-project">
          <Link href={project.href} {...ed(`${at}.title`)}>
            {project.title}
          </Link>
        </h2>
        {project.summary && <p className="prow-summary" {...ed(`${at}.summary`)}>{project.summary}</p>}
        <dl className="prow-facts">
          {project.role && (
            <div>
              <dt {...ed("copy.labelRole")}>{copy.labelRole}</dt>
              <dd {...ed(`${at}.role`)}>{project.role}</dd>
            </div>
          )}
          {project.software.length > 0 && (
            <div>
              <dt {...ed("copy.labelTools")}>{copy.labelTools}</dt>
              <dd {...ed(`${at}.software`)}>{project.software.join(", ")}</dd>
            </div>
          )}
        </dl>
        <Link href={project.href} className="link-arrow">
          <T k="copy.projectView">{copy.projectView}</T> <ArrowRight />
        </Link>
      </div>
    </article>
  );
}
