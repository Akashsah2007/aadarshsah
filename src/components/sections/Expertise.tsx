import { useState } from "react";
import Link from "@/components/Link";
import { ArrowRight } from "lucide-react";
import type { Services, SiteCopy } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { CATEGORIES, type CategorySlug } from "@/lib/categories";
import { DisciplineMotif } from "@/components/graphics/Motifs";
import { SectionMedia } from "@/components/media/SectionMedia";
import { fill } from "@/lib/format";
import { Accent } from "@/components/site/Accent";
import { ed, itemMark, pick, slotMark } from "@/lib/edit";

/* Text column + staggered 2×2 tiles (the reference's skills composition). On phones the tiles swipe. */
export function Expertise({
  services,
  copy,
  media,
}: {
  services: Services;
  copy: SiteCopy;
  media: Partial<Record<CategorySlug, MediaLite | null>>;
}) {
  const [active, setActive] = useState(0);
  return (
    <section className="section expertise" id="expertise" aria-labelledby="expertise-title">
      <div className="container expertise-grid">
        <div className="expertise-intro titled" data-reveal>
          <h2 id="expertise-title" className="h-section" {...ed("copy.expertiseTitle")}>
            <Accent text={copy.expertiseTitle} />
          </h2>
          <p className="expertise-lede" {...ed("services.intro")}>{services.intro}</p>

          {/* The wider practice stays quiet, so the section keeps a single idea: four disciplines. */}
          {services.practices.length > 0 && (
            <div className="practice-line">
              <dl>
                {services.practices.map((p, i) => (
                  <div key={i} {...itemMark("services.practices", i)}>
                    <dt {...ed(`services.practices.${i}.title`)}>{p.title}</dt>
                    {p.text && <dd {...ed(`services.practices.${i}.text`)}>{p.text}</dd>}
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        <div
          className="expertise-tiles"
          role="list"
          onScroll={(e) => {
            // Phones swipe through the tiles; keep the little pager in step.
            const el = e.currentTarget;
            const first = el.firstElementChild as HTMLElement | null;
            if (!first) return;
            const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
            setActive(Math.min(CATEGORIES.length - 1, Math.round(el.scrollLeft / step)));
          }}
        >
          {CATEGORIES.map((c, i) => {
            const d = services.disciplines.find((x) => x.slug === c.slug);
            if (!d) return null;
            const m = media[c.slug];
            const at = `services.disciplines.${c.slug}`;
            return (
              <article
                key={c.slug}
                role="listitem"
                className={`tile tone-${c.tone}`}
                data-reveal
                style={{ "--d": i } as React.CSSProperties}
              >
                <div className={`tile-screen${m ? " tile-screen--media" : ""}`} {...slotMark(`discipline:${c.slug}`)}>
                  {m ? <SectionMedia media={m} mode="ambient" /> : <DisciplineMotif slug={c.slug} className="tile-motif" />}
                </div>
                <div className="tile-body">
                  <h3 className="tile-title" {...ed(`${at}.title`)}>{d.title}</h3>
                  <p className="tile-tagline" {...ed(`${at}.tagline`)}>{d.tagline}</p>
                  <p className="tile-desc" {...ed(`${at}.description`)}>{d.description}</p>
                  {d.deliverables.length > 0 && (
                    <ul className="tile-list">
                      {d.deliverables.map((x, j) => (
                        <li key={j} {...itemMark(`${at}.deliverables`, j)} {...ed(`${at}.deliverables.${j}`)}>
                          {x}
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link href={`/work/${c.slug}`} className="tile-link" {...pick("copy.expertiseView")}>
                    {fill(copy.expertiseView, { service: d.title.toLowerCase() })} <ArrowRight aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        <div className="tiles-pager" aria-hidden="true">
          {CATEGORIES.map((c, i) => (
            <span key={c.slug} className={i === active ? "is-on" : undefined} />
          ))}
        </div>
      </div>
    </section>
  );
}
