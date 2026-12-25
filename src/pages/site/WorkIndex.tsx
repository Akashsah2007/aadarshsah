import { ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES } from "@/lib/categories";
import { usePageMeta, useSite } from "@/site/SiteData";
import { workDescription } from "@/lib/seo";
import { portfolioOnly } from "@/lib/cards";
import { GYM_PATH } from "@/lib/gym";
import { ContactSheet } from "@/components/media/ContactSheet";
import { DisciplineMotif } from "@/components/graphics/Motifs";
import { Accent } from "@/components/site/Accent";

export default function WorkIndexPage() {
  const { content, projects: all } = useSite();
  const projects = portfolioOnly(all);
  const { services, copy } = content;
  usePageMeta("Work", workDescription(content.profile.name));

  return (
    <>
      <header className="page-head container">
        <p className="eyebrow">
          <span className="rec-dot" aria-hidden="true" /> The reel
        </p>
        <h1 className="page-title t-display">
          <Accent text={copy.workPageTitle} />
        </h1>
        <p className="page-lede">
          {projects.length} project{projects.length === 1 ? "" : "s"} across four disciplines. {copy.workPageLede}
        </p>
        <nav className="chapter-index" aria-label="Disciplines">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/work#${c.slug}`}>
              <small>{c.index}</small>
              {c.label}
            </Link>
          ))}
        </nav>
      </header>

      {CATEGORIES.map((c) => {
        const d = services.disciplines.find((x) => x.slug === c.slug);
        const items = projects.filter((p) => p.category === c.slug);
        const atGym = !items.length && all.some((p) => p.collab && p.category === c.slug);
        return (
          <section key={c.slug} id={c.slug} className="chapter" aria-labelledby={`${c.slug}-title`}>
            <div className="container">
              <header className="chapter-head" data-reveal>
                <div className={`chapter-motif tone-${c.tone}`}>
                  <DisciplineMotif slug={c.slug} />
                </div>
                <div className="chapter-text">
                  <p className="meta text-teal">
                    Chapter {c.index}
                    {items.length > 0 && ` · ${items.length} project${items.length === 1 ? "" : "s"}`}
                  </p>
                  <h2 id={`${c.slug}-title`} className="h-section">
                    {d?.title ?? c.label}
                  </h2>
                  {d && <p className="body-muted">{d.description}</p>}
                </div>
                <Link href={`/work/${c.slug}`} className="btn btn--ghost chapter-cta">
                  Open {c.label.toLowerCase()} <ArrowRight />
                </Link>
              </header>
              {items.length ? (
                <ContactSheet projects={items.slice(0, 6)} />
              ) : atGym ? (
                <p className="empty-note">
                  See the {c.label.toLowerCase()} I made for the gym on <Link href={GYM_PATH}>its own page</Link>.
                </p>
              ) : (
                <p className="empty-note">New {c.label.toLowerCase()} work is on its way.</p>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}
