import { useParams } from "react-router";
import { ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { usePageMeta, useSite } from "@/site/SiteData";
import { categoryDescription } from "@/lib/seo";
import { portfolioOnly } from "@/lib/cards";
import { GYM_PATH, gymName } from "@/lib/gym";
import { SectionMedia } from "@/components/media/SectionMedia";
import { DisciplineMotif } from "@/components/graphics/Motifs";
import { ProjectRow } from "@/components/work/ProjectRow";
import NotFoundPage from "./NotFound";

export default function CategoryPage() {
  const { category = "" } = useParams();
  const { content, slots, projects: all } = useSite();
  const c = getCategory(category);
  const d = c ? content.services.disciplines.find((x) => x.slug === c.slug) : undefined;
  usePageMeta(c ? c.label : "Not found", c ? categoryDescription(c.label, content.profile.name, d?.description) : undefined);
  if (!c) return <NotFoundPage embedded />;

  const { copy } = content;
  const media = slots.disciplines[c.slug] ?? null;
  const projects = portfolioOnly(all).filter((p) => p.category === c.slug);
  const atGym = all.filter((p) => p.collab && p.category === c.slug).length;

  return (
    <>
      <header className="cat-hero">
        <div className="container cat-hero-grid">
          <div className="cat-hero-text">
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/work">Work</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{c.label}</span>
            </nav>
            <p className="meta cat-count">
              Discipline {c.index} / 04{projects.length > 0 && ` · ${projects.length} project${projects.length === 1 ? "" : "s"}`}
            </p>
            <h1 className="page-title t-display">{d?.title ?? c.label}</h1>
            {d && (
              <>
                <p className="cat-tagline">{d.tagline}</p>
                <p className="cat-desc">{d.description}</p>
                {d.deliverables.length > 0 && (
                  <ul className="cat-deliverables">
                    {d.deliverables.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div
            className={`cat-hero-motif cropmarks tone-${c.tone}${media ? " cat-hero-motif--media" : ""}`}
            aria-hidden={media ? undefined : true}
          >
            {media ? <SectionMedia media={media} mode="ambient" /> : <DisciplineMotif slug={c.slug} />}
          </div>
        </div>
        <nav className="container cat-switch" aria-label="Other disciplines">
          {CATEGORIES.map((x) => (
            <Link key={x.slug} href={`/work/${x.slug}`} aria-current={x.slug === c.slug ? "page" : undefined}>
              <small>{x.index}</small>
              {x.label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="section cat-list" aria-label={`${c.label} projects`}>
        <div className="container">
          {projects.length ? (
            projects.map((p, i) => <ProjectRow key={p.id} project={p} index={i} />)
          ) : atGym ? (
            <div className="empty-state">
              <p className="h-project">
                {atGym} {c.label.toLowerCase()} project{atGym === 1 ? "" : "s"} for {gymName(content.experience)}
              </p>
              <p className="body-muted">The gym work has a page of its own.</p>
              <Link href={GYM_PATH} className="link-arrow">
                See the gym work <ArrowRight />
              </Link>
            </div>
          ) : (
            <div className="empty-state">
              <p className="h-project">New {c.label.toLowerCase()} work is in the edit.</p>
              <p className="body-muted">In the meantime, take a look at the other disciplines or get in touch.</p>
              <Link href="/contact" className="link-arrow">
                Start a project <ArrowRight />
              </Link>
            </div>
          )}
        </div>
      </section>

      <aside className="cta-band on-teal">
        <div className="container cta-band-inner">
          <p className="cta-band-title">{copy.categoryCta.replace("{service}", c.label.toLowerCase())}</p>
          <Link href={`/contact?service=${c.slug}`} className="btn btn--paper">
            Start an enquiry <ArrowRight />
          </Link>
        </div>
      </aside>
    </>
  );
}
