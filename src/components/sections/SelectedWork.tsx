import Link from "@/components/Link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ProjectCardData } from "@/lib/cards";
import { CATEGORIES, SHORT_TEXT, type CategorySlug } from "@/lib/categories";
import { fill, ratioOf } from "@/lib/format";
import { WorkLoop } from "@/components/media/WorkLoop";
import { MediaThumb } from "@/components/media/Media";
import { Accent } from "@/components/site/Accent";
import type { SiteCopy } from "@/lib/content-types";
import { ed, projectMark } from "@/lib/edit";
import { T } from "@/components/site/T";

type Filter = "all" | CategorySlug;


export function SelectedWork({ projects, copy }: { projects: ProjectCardData[]; copy: SiteCopy }) {
  const [filter, setFilter] = useState<Filter>("all");
  const pool = filter === "all" ? projects : projects.filter((p) => p.category === filter);
  const feature = pool.find((p) => p.featured) ?? pool[0];
  const rest = pool.filter((p) => p !== feature);
  const tabs: Filter[] = ["all", ...CATEGORIES.map((c) => c.slug).filter((s) => projects.some((p) => p.category === s))];
  const allHref = filter === "all" ? "/work" : `/work/${filter}`;
  const allLabel = filter === "all" ? copy.workCta : fill(copy.projectAll, { service: (feature?.categoryLabel ?? filter).toLowerCase() });

  return (
    <section className="section work" id="work" aria-labelledby="work-title">
      <div className="container">
        <header className="work-head" data-reveal>
          <div>
            <h2 id="work-title" className="h-section" {...ed("copy.workTitle")}>
              <Accent text={copy.workTitle} />
            </h2>
          </div>
          {tabs.length > 2 && (
            <div className="work-tabs" role="group" aria-label="Filter work by discipline">
              {tabs.map((t) => (
                <button key={t} type="button" aria-pressed={filter === t} onClick={() => setFilter(t)}>
                  <T k={t === "all" ? "copy.workAllTab" : `copy.${SHORT_TEXT[t]}`}>{t === "all" ? copy.workAllTab : copy[SHORT_TEXT[t]]}</T>
                </button>
              ))}
            </div>
          )}
        </header>

        {feature ? (
          <>
            <FeaturedProject key={feature.id} project={feature} copy={copy} />
            {/* Videos, edits, motion and designs in one moving line. */}
            {(rest.length > 0 ? rest : pool).length > 0 && (
              <WorkLoop key={filter} projects={rest.length > 0 ? rest : pool} label="More work, moving" className="work-loop" />
            )}
          </>
        ) : (
          <p className="empty-note" {...ed("copy.workEmpty")}>{copy.workEmpty}</p>
        )}

        <div className="work-foot">
          <Link href={allHref} className="link-arrow">
            {filter === "all" ? <T k="copy.workCta">{allLabel}</T> : allLabel} <ArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}

function FeaturedProject({ project, copy }: { project: ProjectCardData; copy: SiteCopy }) {
  const at = `project.${project.id}`;
  const [r, setR] = useState(() => (project.cover && ratioOf(project.cover.width, project.cover.height)) || 16 / 9);
  return (
    <article className="feature" style={{ "--r": r } as React.CSSProperties} data-reveal {...projectMark(project.id)}>
      <Link href={project.href} className="feature-media" aria-label={`Open ${project.title}`} tabIndex={-1}>
        {project.cover ? (
          <MediaThumb media={project.cover} onRatio={setR} priority />
        ) : (
          <div className="frame thumb thumb-missing" />
        )}
      </Link>
      <div className="feature-text">
        <p className="feature-meta">
          <span>{project.categoryLabel}</span>
          {project.year && <span {...ed(`${at}.year`)}>{project.year}</span>}
        </p>
        <h3 className="h-project">
          <Link href={project.href} {...ed(`${at}.title`)}>
            {project.title}
          </Link>
        </h3>
        {project.type && <p className="feature-type" {...ed(`${at}.type`)}>{project.type}</p>}
        {project.summary && <p className="feature-summary" {...ed(`${at}.summary`)}>{project.summary}</p>}
        <dl className="feature-facts">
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
        <Link href={project.href} className="btn">
          <T k="copy.projectView">{copy.projectView}</T> <ArrowRight />
        </Link>
      </div>
    </article>
  );
}
