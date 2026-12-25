import Link from "@/components/Link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ProjectCardData } from "@/lib/cards";
import { CATEGORIES, SHORT_LABELS, type CategorySlug } from "@/lib/categories";
import { formatDuration, ratioLabel, ratioOf } from "@/lib/format";
import { WorkLoop } from "@/components/media/WorkLoop";
import { MediaThumb } from "@/components/media/Media";
import { Slate } from "@/components/site/Slate";
import { Accent } from "@/components/site/Accent";
import type { SiteCopy } from "@/lib/content-types";

type Filter = "all" | CategorySlug;


export function SelectedWork({ projects, copy }: { projects: ProjectCardData[]; copy: SiteCopy }) {
  const [filter, setFilter] = useState<Filter>("all");
  const pool = filter === "all" ? projects : projects.filter((p) => p.category === filter);
  const feature = pool.find((p) => p.featured) ?? pool[0];
  const rest = pool.filter((p) => p !== feature);
  const tabs: Filter[] = ["all", ...CATEGORIES.map((c) => c.slug).filter((s) => projects.some((p) => p.category === s))];
  const allHref = filter === "all" ? "/work" : `/work/${filter}`;
  const allLabel = filter === "all" ? copy.workCta : `All ${CATEGORIES.find((c) => c.slug === filter)?.label.toLowerCase()}`;

  return (
    <section className="section work" id="work" aria-labelledby="work-title">
      <div className="container">
        <header className="work-head" data-reveal>
          <div>
            <Slate label={copy.workLabel} />
            <h2 id="work-title" className="h-section">
              <Accent text={copy.workTitle} />
            </h2>
          </div>
          {tabs.length > 2 && (
            <div className="work-tabs" role="group" aria-label="Filter work by discipline">
              {tabs.map((t) => (
                <button key={t} type="button" aria-pressed={filter === t} onClick={() => setFilter(t)}>
                  {t === "all" ? "All" : SHORT_LABELS[t]}
                </button>
              ))}
            </div>
          )}
        </header>

        {feature ? (
          <>
            <FeaturedProject key={feature.id} project={feature} />
            {/* Videos, edits, motion and designs in one moving line. */}
            {(rest.length > 0 ? rest : pool).length > 0 && (
              <WorkLoop key={filter} projects={rest.length > 0 ? rest : pool} label="More work, moving" className="work-loop" />
            )}
          </>
        ) : (
          <p className="empty-note">{copy.workEmpty}</p>
        )}

        <div className="work-foot">
          <Link href={allHref} className="link-arrow">
            {allLabel} <ArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}

function FeaturedProject({ project }: { project: ProjectCardData }) {
  const [r, setR] = useState(() => (project.cover && ratioOf(project.cover.width, project.cover.height)) || 16 / 9);
  // The video's or photo's shape and length, e.g. "9:16 · 0:45" (length isn't known for YouTube links).
  const format = project.cover ? [ratioLabel(project.cover.width, project.cover.height), formatDuration(project.cover.duration)].filter(Boolean).join(" · ") : "";
  return (
    <article className="feature cropmarks" style={{ "--r": r } as React.CSSProperties} data-reveal>
      <Link href={project.href} className="feature-media" aria-label={`Open ${project.title}`} tabIndex={-1}>
        {project.cover ? (
          <MediaThumb media={project.cover} onRatio={setR} priority />
        ) : (
          <div className="frame thumb thumb-missing" />
        )}
      </Link>
      <div className="feature-text">
        <p className="feature-meta">
          <span className="feature-flag">Featured</span>
          <span>{project.categoryLabel}</span>
          {project.year && <span>{project.year}</span>}
        </p>
        <h3 className="h-project">
          <Link href={project.href}>{project.title}</Link>
        </h3>
        {project.type && <p className="feature-type">{project.type}</p>}
        {project.summary && <p className="feature-summary">{project.summary}</p>}
        <dl className="feature-facts">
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
          {format && (
            <div>
              <dt>Format</dt>
              <dd>{format}</dd>
            </div>
          )}
        </dl>
        <Link href={project.href} className="btn">
          View project <ArrowRight />
        </Link>
      </div>
    </article>
  );
}
