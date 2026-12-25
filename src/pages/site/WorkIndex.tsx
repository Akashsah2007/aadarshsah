import { ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES, disciplineName } from "@/lib/categories";
import { usePageMeta, useSite } from "@/site/SiteData";
import { workDescription } from "@/lib/seo";
import { portfolioOnly } from "@/lib/cards";
import { fill } from "@/lib/format";
import { GYM_PATH } from "@/lib/gym";
import { ContactSheet } from "@/components/media/ContactSheet";
import { Accent } from "@/components/site/Accent";
import { ed, pick } from "@/lib/edit";
import { T } from "@/components/site/T";

export default function WorkIndexPage() {
  const { content, projects: all } = useSite();
  const projects = portfolioOnly(all);
  const { services, copy } = content;
  usePageMeta("Work", workDescription(content.profile.name));

  return (
    <>
      <header className="page-head container">
        <h1 className="page-title t-display" {...ed("copy.workPageTitle")}>
          <Accent text={copy.workPageTitle} />
        </h1>
        <nav className="chapter-index" aria-label="Disciplines">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/work#${c.slug}`} {...ed(`services.disciplines.${c.slug}.title`)}>
              {disciplineName(services, c.slug)}
            </Link>
          ))}
        </nav>
      </header>

      {CATEGORIES.map((c) => {
        const d = services.disciplines.find((x) => x.slug === c.slug);
        const name = disciplineName(services, c.slug);
        const items = projects.filter((p) => p.category === c.slug);
        const atGym = !items.length && all.some((p) => p.collab && p.category === c.slug);
        return (
          <section key={c.slug} id={c.slug} className="chapter" aria-labelledby={`${c.slug}-title`}>
            <div className="container">
              <header className="chapter-head" data-reveal>
                <div className="chapter-text">
                  <h2 id={`${c.slug}-title`} className="h-section" {...ed(`services.disciplines.${c.slug}.title`)}>
                    {name}
                  </h2>
                  {d && <p className="body-muted" {...ed(`services.disciplines.${c.slug}.description`)}>{d.description}</p>}
                </div>
                <Link href={`/work/${c.slug}`} className="btn btn--ghost chapter-cta" {...pick("copy.workPageOpen")}>
                  {fill(copy.workPageOpen, { service: name.toLowerCase() })} <ArrowRight />
                </Link>
              </header>
              {items.length ? (
                <ContactSheet projects={items.slice(0, 6)} />
              ) : atGym ? (
                <p className="empty-note">
                  <T k="copy.categoryGymText">{copy.categoryGymText}</T> <Link href={GYM_PATH} {...ed("copy.categoryGymLink")}>{copy.categoryGymLink}</Link>
                </p>
              ) : (
                <p className="empty-note" {...pick("copy.workPageEmpty")}>{fill(copy.workPageEmpty, { service: name.toLowerCase() })}</p>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
}
