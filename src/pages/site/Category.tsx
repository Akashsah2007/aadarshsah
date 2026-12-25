import { useParams } from "react-router";
import { ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES, disciplineName, getCategory } from "@/lib/categories";
import { usePageMeta, useSite } from "@/site/SiteData";
import { categoryDescription } from "@/lib/seo";
import { portfolioOnly } from "@/lib/cards";
import { fill } from "@/lib/format";
import { GYM_PATH, gymName } from "@/lib/gym";
import { SectionMedia } from "@/components/media/SectionMedia";
import { ProjectRow } from "@/components/work/ProjectRow";
import NotFoundPage from "./NotFound";
import { ed, itemMark, pick, slotMark } from "@/lib/edit";
import { T } from "@/components/site/T";

export default function CategoryPage() {
  const { category = "" } = useParams();
  const { content, slots, projects: all } = useSite();
  const c = getCategory(category);
  const d = c ? content.services.disciplines.find((x) => x.slug === c.slug) : undefined;
  const name = disciplineName(content.services, category);
  usePageMeta(c ? name : "Not found", c ? categoryDescription(name, content.profile.name, d?.description) : undefined);
  if (!c) return <NotFoundPage embedded />;

  const { copy } = content;
  const service = name.toLowerCase();
  const at = `services.disciplines.${c.slug}`;
  const media = slots.disciplines[c.slug] ?? null;
  const projects = portfolioOnly(all).filter((p) => p.category === c.slug);
  const atGym = all.filter((p) => p.collab && p.category === c.slug).length;

  return (
    <>
      <header className="cat-hero">
        <div className={`container${media ? " cat-hero-grid" : ""}`}>
          <div className="cat-hero-text">
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/work" {...ed("copy.navWork")}>{copy.navWork}</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{name}</span>
            </nav>
            <h1 className="page-title t-display" {...ed(`${at}.title`)}>{name}</h1>
            {d && (
              <>
                <p className="cat-tagline" {...ed(`${at}.tagline`)}>{d.tagline}</p>
                <p className="cat-desc" {...ed(`${at}.description`)}>{d.description}</p>
                {d.deliverables.length > 0 && (
                  <ul className="cat-deliverables">
                    {d.deliverables.map((x, i) => (
                      <li key={i} {...itemMark(`${at}.deliverables`, i)} {...ed(`${at}.deliverables.${i}`)}>
                        {x}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          {media && (
            <div className={`cat-hero-motif cat-hero-motif--media tone-${c.tone}`} {...slotMark(`discipline:${c.slug}`)}>
              <SectionMedia media={media} mode="ambient" />
            </div>
          )}
        </div>
        <nav className="container cat-switch" aria-label="Other disciplines">
          {CATEGORIES.map((x) => (
            <Link key={x.slug} href={`/work/${x.slug}`} aria-current={x.slug === c.slug ? "page" : undefined} {...ed(`services.disciplines.${x.slug}.title`)}>
              {disciplineName(content.services, x.slug)}
            </Link>
          ))}
        </nav>
      </header>

      <section className="section cat-list" aria-label={`${name} projects`}>
        <div className="container">
          {projects.length ? (
            projects.map((p, i) => <ProjectRow key={p.id} project={p} index={i} />)
          ) : atGym ? (
            <div className="empty-state">
              <p className="h-project">
                {atGym} {service} project{atGym === 1 ? "" : "s"} for {gymName(content.experience)}
              </p>
              <p className="body-muted" {...ed("copy.categoryGymText")}>{copy.categoryGymText}</p>
              <Link href={GYM_PATH} className="link-arrow">
                <T k="copy.categoryGymLink">{copy.categoryGymLink}</T> <ArrowRight />
              </Link>
            </div>
          ) : (
            <div className="empty-state">
              <p className="h-project" {...pick("copy.categoryEmpty")}>{fill(copy.categoryEmpty, { service })}</p>
              <p className="body-muted" {...ed("copy.categoryEmptyText")}>{copy.categoryEmptyText}</p>
              <Link href="/contact" className="link-arrow">
                <T k="copy.navCta">{copy.navCta}</T> <ArrowRight />
              </Link>
            </div>
          )}
        </div>
      </section>

      <aside className="cta-band on-teal">
        <div className="container cta-band-inner">
          <p className="cta-band-title" {...pick("copy.categoryCta")}>{fill(copy.categoryCta, { service })}</p>
          <Link href={`/contact?service=${c.slug}`} className="btn btn--paper">
            <T k="copy.ctaButton">{copy.ctaButton}</T> <ArrowRight />
          </Link>
        </div>
      </aside>
    </>
  );
}
