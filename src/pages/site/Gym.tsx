import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { gymDescription, gymMonths, gymName, gymPeriod } from "@/lib/gym";
import { paragraphs, ratioOf } from "@/lib/format";
import { usePageMeta, useSite } from "@/site/SiteData";
import { SectionMedia } from "@/components/media/SectionMedia";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { Accent } from "@/components/site/Accent";
import { Slate } from "@/components/site/Slate";
import { ProjectRow } from "@/components/work/ProjectRow";

/* The gym collaboration's own page: who, what I did, the work itself and the letter. None of it appears in the main portfolio. */
export default function GymPage() {
  const { content, slots, projects: all } = useSite();
  const { experience: gym, copy, profile } = content;
  const { experience: logo, letter } = slots;
  const name = gymName(gym);
  usePageMeta(name, gymDescription(gym, profile.name));

  const projects = all.filter((p) => p.collab);
  const socials = gym.socials.filter((s) => s.url);
  const months = gymMonths(gym.months);
  const facts = [
    gym.period.trim() && { label: "Dates", value: gymPeriod(gym) },
    months && { label: "Duration", value: months },
    projects.length > 0 && { label: "On this page", value: `${projects.length} project${projects.length === 1 ? "" : "s"}` },
  ].filter(Boolean) as { label: string; value: string }[];
  const letterRatio = letter ? (ratioOf(letter.width, letter.height) ?? 0.75) : 0.75;

  return (
    <article className="gym-page">
      <header className="gym-hero experience on-teal">
        <div className="container gym-hero-grid">
          <div>
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{gym.navLabel}</span>
            </nav>
            <Slate label={copy.experienceLabel} />
            <h1 className="page-title t-display">{name}</h1>
            {gym.title && <p className="gym-tagline">{gym.title}</p>}
            {gym.description && <p className="gym-desc">{gym.description}</p>}
            <div className="gym-actions">
              {projects.length > 0 && (
                <Link href="/gym#gym-work" className="btn btn--paper">
                  See the work <ArrowDown aria-hidden="true" />
                </Link>
              )}
              {socials.length > 0 && (
                <ul className="social-row">
                  {socials.map((s) => (
                    <li key={s.platform}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${name} on ${SOCIAL_LABELS[s.platform]}`}>
                        <SocialIcon platform={s.platform} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {(logo || facts.length > 0) && (
            <aside className="gym-sheet" aria-label="At a glance">
              {logo && (
                <div className="gym-sheet-logo">
                  <SectionMedia media={logo} mode="ambient" />
                </div>
              )}
              <dl>
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          )}
        </div>
        <div className="perfs perfs--bottom" aria-hidden="true" />
      </header>

      {gym.responsibilities.length > 0 && (
        <section className="section gym-services" aria-labelledby="gym-services-title">
          <div className="container">
            <h2 id="gym-services-title" className="h-section" data-reveal>
              What I <span className="text-teal">did</span>
            </h2>
            <ol className="gym-service-list">
              {gym.responsibilities.map((r, i) => (
                <li key={r.title} data-reveal style={{ "--d": i % 4 } as React.CSSProperties}>
                  <span className="t-display" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3>{r.title}</h3>
                  {r.text && <p>{r.text}</p>}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(gym.story.trim() || gym.highlights.length > 0) && (
        <section className="section gym-story" aria-label="The story">
          <div className={`container gym-story-grid${gym.story.trim() && gym.highlights.length ? "" : " gym-story-grid--solo"}`}>
            {gym.story.trim() && (
              <div className="prose" data-reveal>
                {paragraphs(gym.story).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}
            {gym.highlights.length > 0 && (
              <ul className="gym-highlights">
                {gym.highlights.map((h, i) => (
                  <li key={h.title} data-reveal style={{ "--d": i % 4 } as React.CSSProperties}>
                    <h3>{h.title}</h3>
                    {h.text && <p>{h.text}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section className="section gym-work" id="gym-work" aria-labelledby="gym-work-title">
        <div className="container">
          <h2 id="gym-work-title" className="h-section" data-reveal>
            <Accent text={gym.workTitle} />
          </h2>
          {projects.length ? projects.map((p, i) => <ProjectRow key={p.id} project={p} index={i} />) : <p className="empty-note">{copy.workEmpty}</p>}
        </div>
      </section>

      {letter && (
        <section className="section gym-letter" aria-labelledby="gym-letter-title">
          <div className="container gym-letter-grid">
            <div data-reveal>
              <h2 id="gym-letter-title" className="h-section">
                Proof of <span className="text-teal">work</span>
              </h2>
              {gym.letterCaption && <p className="body-muted">{gym.letterCaption}</p>}
              <a href={letter.src} target="_blank" rel="noopener noreferrer" className="link-arrow">
                Open it full size <ArrowRight aria-hidden="true" />
              </a>
            </div>
            <a
              href={letter.src}
              target="_blank"
              rel="noopener noreferrer"
              className="gym-letter-sheet cropmarks"
              style={{ "--r": letterRatio } as React.CSSProperties}
              aria-label="Open the letter full size"
              data-reveal
            >
              <img src={letter.thumb || letter.src} alt={letter.alt} loading="lazy" decoding="async" />
            </a>
          </div>
        </section>
      )}

      <aside className="cta-band on-teal">
        <div className="container cta-band-inner">
          <p className="cta-band-title">{copy.projectCta}</p>
          <Link href="/contact" className="btn btn--paper">
            Start an enquiry <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </aside>
    </article>
  );
}
