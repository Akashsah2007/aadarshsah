import { Navigate, useParams } from "react-router";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import Link from "@/components/Link";
import { disciplineName, fieldText, getCategory } from "@/lib/categories";
import { liteOf, projectHref, type ProjectCardData } from "@/lib/cards";
import { GYM_PATH } from "@/lib/gym";
import { fill, orientation, paragraphs, ratioOf } from "@/lib/format";
import type { SiteCopy } from "@/lib/content-types";
import type { ProjectPayload } from "@/lib/payloads";
import type { MediaLite } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { usePageMeta, useSite } from "@/site/SiteData";
import { projectDescription } from "@/lib/seo";
import { MediaPlayer } from "@/components/media/Media";
import { MediaSheet } from "@/components/media/ContactSheet";
import NotFoundPage from "./NotFound";
import { ed, projectMark } from "@/lib/edit";
import { T } from "@/components/site/T";

export default function ProjectPage() {
  const { category = "", slug = "" } = useParams();
  const { content, projects, project: booted } = useSite();
  // Opened directly, the page already carries its project; coming from another page, it's fetched.
  const ready = booted?.project.slug === slug ? booted : undefined;
  const fetched = useApi<ProjectPayload>(ready ? null : `/api/projects/${encodeURIComponent(slug)}`);
  const data = ready ?? fetched.data;
  const project = data?.project;
  // The card from the page's boot data lets the header and poster appear instantly while the rest loads.
  const card = projects.find((p) => p.slug === slug);
  const shown = project ?? card;
  const shownCategory = shown ? getCategory(shown.category) : undefined;
  usePageMeta(
    shown?.title ?? "Project",
    shown && shownCategory ? projectDescription(shown.title, disciplineName(content.services, shownCategory.slug), content.profile.name, shown.summary) : undefined
  );

  if (!ready && fetched.loading) return card ? <ProjectSkeleton card={card} /> : <div className="project-loading" aria-busy="true" />;
  if (!data || !project) return <NotFoundPage embedded />;
  if (project.category !== category) return <Navigate to={projectHref(project)} replace />;

  const c = getCategory(project.category)!;
  const { copy } = content;
  const name = disciplineName(content.services, c.slug);
  const cover = liteOf(project.cover, project.title);
  const gallery = project.media
    .filter((m) => m.id !== project.cover?.id)
    .map((m) => liteOf(m, project.title))
    .filter((m): m is MediaLite => m !== null);
  const split = cover ? orientation(cover.width, cover.height) === "portrait" : false;
  // The work is never taller than the viewport allows; width follows its own ratio.
  const maxH = split ? "min(70vh, 680px)" : "min(62vh, 620px)";
  const r = cover ? ratioOf(cover.width, cover.height) : null;
  const stageVars = r ? { "--r": r, "--maxh": maxH } : {};

  const filled = c.fields.filter((f) => project.details[f.key]?.trim());
  const [brief, ...story] = filled[0]?.key === c.fields[0].key ? filled : [undefined, ...filled];
  const { prev, next } = data;

  const at = `project.${project.id}`;
  const spec = (label: keyof SiteCopy, field: string, value: string): Spec => ({ label: copy[label], labelAt: `copy.${label}`, value, at: `${at}.${field}` });
  const meta = [
    spec(fieldText(c.slug, "type"), "type", project.type),
    spec("projectYear", "year", project.year),
    spec("projectClient", "client", project.client),
    spec("projectRole", "role", project.role),
    spec(fieldText(c.slug, "software"), "software", project.software.join(", ")),
  ].filter((m) => m.value);

  return (
    <article className={`project${split ? " project--split" : ""}`}>
      <header className="container project-head">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Trail collab={project.collab} category={c.slug} />
          <span aria-hidden="true">/</span>
          <span aria-current="page">{project.title}</span>
        </nav>
        {data.draft && (
          <p className="draft-flag">
            Draft preview — only visible while you&apos;re signed in.{" "}
            <Link href={`/admin/projects/${project.id}`}>Edit project</Link>
          </p>
        )}
        <div className="project-head-grid">
          <div className="project-head-main">
            <h1 className="project-title t-display" {...ed(`${at}.title`)}>{project.title}</h1>
            {project.summary && <p className="lead project-summary" {...ed(`${at}.summary`)}>{project.summary}</p>}
            {project.link && (
              <a href={project.link} target="_blank" rel="noopener noreferrer" className="btn btn--ghost btn--sm project-link">
                <T k="copy.projectLive">{copy.projectLive}</T> <ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
          {/* Vertical work sits beside its specs instead, so it starts higher on the page. */}
          {meta.length > 0 && !split && <Specs meta={meta} className="project-meta--top" />}
        </div>
      </header>

      <div className={`project-body${split ? " project-body--split container" : ""}`} style={stageVars as React.CSSProperties}>
        {cover && (
          <section className={`project-stage${split ? "" : " project-stage--band"}`} aria-label={c.finalLabel} {...projectMark(project.id)}>
            <div className={split ? "" : "container"}>
              <div className="stage-inner">
                <div className="stage-media">
                  <MediaPlayer media={cover} maxHeight={maxH} />
                  {project.link && (
                    <a href={project.link} target="_blank" rel="noopener noreferrer" className="stage-link" aria-label="View the live project">
                      <ExternalLink aria-hidden="true" />
                    </a>
                  )}
                </div>
                {cover.caption && <p className="stage-caption">{cover.caption}</p>}
              </div>
            </div>
          </section>
        )}

        <section className={`project-story${split ? "" : " container"}`} aria-label="Project story">
          {/* Phones: the specs follow the work (the copy in the header is hidden there). */}
          {meta.length > 0 && <Specs meta={meta} className={split ? "project-meta--side" : "project-meta--below"} />}
          {brief && (
            <div className="story-brief" data-reveal>
              <h2 className="meta" {...ed(`copy.${fieldText(c.slug, brief.key)}`)}>{copy[fieldText(c.slug, brief.key)]}</h2>
              <p className="story-brief-text" {...ed(`${at}.details.${brief.key}`)}>{project.details[brief.key]}</p>
            </div>
          )}
          {story.length > 0 && (
            <ol className="story-list">
              {story.map((f) =>
                f ? (
                  <li key={f.key} className="story-row" data-reveal>
                    <h2 className="story-label" {...ed(`copy.${fieldText(c.slug, f.key)}`)}>
                      {copy[fieldText(c.slug, f.key)]}
                    </h2>
                    <div className="prose" {...ed(`${at}.details.${f.key}`, true)}>
                      {paragraphs(project.details[f.key]).map((p, j) => (
                        <p key={j}>{p}</p>
                      ))}
                    </div>
                  </li>
                ) : null
              )}
            </ol>
          )}
          {!filled.length && !cover && <p className="empty-note" {...ed("copy.projectSoon")}>{copy.projectSoon}</p>}
        </section>
      </div>

      {gallery.length > 0 && (
        <section className="container project-gallery" aria-labelledby="gallery-title" {...projectMark(project.id)}>
          <h2 id="gallery-title" className="meta text-teal" {...ed("copy.projectMore")}>
            {copy.projectMore}
          </h2>
          <MediaSheet items={gallery} />
        </section>
      )}

      <p className="container project-back">
        <Link href={project.collab ? GYM_PATH : `/work/${c.slug}`} className="link-arrow">
          <ArrowLeft aria-hidden="true" /> {project.collab ? <T k="copy.projectAllGym">{copy.projectAllGym}</T> : fill(copy.projectAll, { service: name.toLowerCase() })}
        </Link>
      </p>
      {(prev || next) && (
        <nav className="project-nav container" aria-label="More projects">
          {prev && (
            <Link href={prev.href} className="project-nav-link">
              <NavThumb card={prev} />
              <span className="project-nav-text">
                <small>
                  <ArrowLeft aria-hidden="true" /> <T k="copy.projectPrevious">{copy.projectPrevious}</T>
                </small>
                <span {...ed(`project.${prev.id}.title`)}>{prev.title}</span>
              </span>
            </Link>
          )}
          {next && (
            <Link href={next.href} className="project-nav-link project-nav-link--next">
              <NavThumb card={next} />
              <span className="project-nav-text">
                <small>
                  <T k="copy.projectNext">{copy.projectNext}</T> <ArrowRight aria-hidden="true" />
                </small>
                <span {...ed(`project.${next.id}.title`)}>{next.title}</span>
              </span>
            </Link>
          )}
        </nav>
      )}

      <aside className="cta-band on-teal">
        <div className="container cta-band-inner">
          <p className="cta-band-title" {...ed("copy.projectCta")}>{copy.projectCta}</p>
          <Link href={`/contact?service=${c.slug}`} className="btn btn--paper">
            <T k="copy.ctaButton">{copy.ctaButton}</T> <ArrowRight />
          </Link>
        </div>
      </aside>
    </article>
  );
}

/* Where a piece belongs: the gym page, or the portfolio and its discipline. */
function Trail({ collab, category }: { collab: boolean; category: string }) {
  const { copy, experience, services } = useSite().content;
  if (collab) return <Link href={GYM_PATH}>{experience.navLabel}</Link>;
  return (
    <>
      <Link href="/work">{copy.navWork}</Link>
      <span aria-hidden="true">/</span>
      <Link href={`/work/${category}`}>{disciplineName(services, category)}</Link>
    </>
  );
}

interface Spec {
  label: string;
  labelAt: string;
  value: string;
  at: string;
}

function Specs({ meta, className }: { meta: Spec[]; className: string }) {
  return (
    <dl className={`project-meta ${className}`}>
      {meta.map((m) => (
        <div key={m.at}>
          <dt {...ed(m.labelAt)}>{m.label}</dt>
          <dd {...ed(m.at)}>{m.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* A small still beside the previous/next links, at the piece's own ratio. */
function NavThumb({ card }: { card: ProjectCardData }) {
  const still = card.cover?.poster || (card.cover?.kind === "image" ? card.cover.src : "");
  if (!still || !card.cover) return null;
  return (
    <span className="project-nav-thumb" style={{ aspectRatio: `${card.cover.width || 16} / ${card.cover.height || 9}` }} aria-hidden="true">
      <img src={still} alt="" loading="lazy" decoding="async" onError={(e) => ((e.currentTarget.parentElement as HTMLElement).hidden = true)} />
    </span>
  );
}

/* Shown for the moment it takes to load a project: the real title and poster, the rest as placeholders. */
function ProjectSkeleton({ card }: { card: ProjectCardData }) {
  const c = getCategory(card.category)!;
  const still = card.cover?.poster || (card.cover?.kind === "image" ? card.cover.src : "");
  const r = card.cover ? ratioOf(card.cover.width, card.cover.height) : null;
  return (
    <article className="project project--loading" aria-busy="true">
      <header className="container project-head">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Trail collab={card.collab} category={c.slug} />
        </nav>
        <div className="project-head-grid">
          <div className="project-head-main">
            <h1 className="project-title t-display">{card.title}</h1>
            {card.summary && <p className="lead project-summary">{card.summary}</p>}
          </div>
        </div>
      </header>
      {still && r && (
        <div className="container">
          <div className="project-skel-stage" style={{ "--r": r } as React.CSSProperties}>
            <img src={still} alt="" decoding="async" onError={(e) => (e.currentTarget.hidden = true)} />
          </div>
        </div>
      )}
    </article>
  );
}
