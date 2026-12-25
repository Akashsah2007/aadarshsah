import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { gymDescription, gymMonths, gymName, gymPeriod } from "@/lib/gym";
import { paragraphs, ratioOf } from "@/lib/format";
import { usePageMeta, useSite } from "@/site/SiteData";
import { SectionMedia } from "@/components/media/SectionMedia";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { Accent } from "@/components/site/Accent";
import { ProjectRow } from "@/components/work/ProjectRow";
import { ed, itemMark, pick, slotMark } from "@/lib/edit";
import { T } from "@/components/site/T";

/* The gym collaboration's own page: who, what I did, the certificate and the letter, then the work itself. None of it appears in the main portfolio. */
export default function GymPage() {
  const { content, slots, projects: all } = useSite();
  const { experience: gym, copy, profile } = content;
  const { experience: logo, letter, certificate } = slots;
  const name = gymName(gym);
  usePageMeta(name, gymDescription(gym, profile.name));

  const projects = all.filter((p) => p.collab);
  const socials = gym.socials.filter((s) => s.url);
  const months = gymMonths(gym.months);
  const facts = [
    gym.period.trim() && { label: copy.gymDates, key: "gymDates", at: "experience.period", value: gymPeriod(gym) },
    months && { label: copy.gymDuration, key: "gymDuration", at: "experience.months", value: months },
    projects.length > 0 && { label: copy.gymProjects, key: "gymProjects", at: "", value: String(projects.length) },
  ].filter(Boolean) as { label: string; key: string; at: string; value: string }[];
  const proofs = [
    certificate && { slot: "certificate", title: copy.certificateLabel, media: certificate, caption: gym.certificateCaption },
    letter && { slot: "letter", title: copy.letterLabel, media: letter, caption: gym.letterCaption },
  ].filter((p) => !!p);

  return (
    <article className="gym-page">
      <header className="gym-hero experience on-teal">
        <div className="container gym-hero-grid">
          <div>
            <nav className="crumbs" aria-label="Breadcrumb">
              <Link href="/" {...ed("copy.navHome")}>{copy.navHome}</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page" {...ed("experience.navLabel")}>{gym.navLabel}</span>
            </nav>
            <h1 className="page-title t-display" {...ed("experience.organisation")}>{name}</h1>
            {gym.title && <p className="gym-tagline" {...ed("experience.title")}>{gym.title}</p>}
            {gym.description && <p className="gym-desc" {...ed("experience.description")}>{gym.description}</p>}
            <div className="gym-actions">
              {projects.length > 0 && (
                <Link href="/gym#gym-work" className="btn btn--paper">
                  <T k="copy.gymSeeWork">{copy.gymSeeWork}</T> <ArrowDown aria-hidden="true" />
                </Link>
              )}
              {socials.length > 0 && (
                <ul className="social-row" {...pick("experience.socials")}>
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
                <div className="gym-sheet-logo" {...slotMark("experience")}>
                  <SectionMedia media={logo} mode="ambient" />
                </div>
              )}
              <dl>
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt {...ed(`copy.${f.key}`)}>{f.label}</dt>
                    <dd {...(f.at ? pick(f.at) : undefined)}>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          )}
        </div>
      </header>

      {gym.responsibilities.length > 0 && (
        <section className="section gym-services" aria-labelledby="gym-services-title">
          <div className="container">
            <h2 id="gym-services-title" className="h-section" data-reveal {...ed("copy.gymServicesTitle")}>
              <Accent text={copy.gymServicesTitle} />
            </h2>
            <ol className="gym-service-list">
              {gym.responsibilities.map((r, i) => (
                <li key={i} data-reveal style={{ "--d": i % 4 } as React.CSSProperties} {...itemMark("experience.responsibilities", i)}>
                  <h3 {...ed(`experience.responsibilities.${i}.title`)}>{r.title}</h3>
                  {r.text && <p {...ed(`experience.responsibilities.${i}.text`)}>{r.text}</p>}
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
              <div className="prose" data-reveal {...ed("experience.story", true)}>
                {paragraphs(gym.story).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}
            {gym.highlights.length > 0 && (
              <ul className="gym-highlights">
                {gym.highlights.map((h, i) => (
                  <li key={i} data-reveal style={{ "--d": i % 4 } as React.CSSProperties} {...itemMark("experience.highlights", i)}>
                    <h3 {...ed(`experience.highlights.${i}.title`)}>{h.title}</h3>
                    {h.text && <p {...ed(`experience.highlights.${i}.text`)}>{h.text}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {proofs.length > 0 && (
        <section className="section gym-proof" aria-labelledby="gym-proof-title">
          <div className="container">
            <h2 id="gym-proof-title" className="h-section" data-reveal {...ed("copy.gymProofTitle")}>
              <Accent text={copy.gymProofTitle} />
            </h2>
            <div className="gym-proof-list">
              {proofs.map((p) => (
                <figure key={p.slot} style={{ "--r": ratioOf(p.media.width, p.media.height) ?? 0.75 } as React.CSSProperties} data-reveal {...slotMark(p.slot)}>
                  <a href={p.media.src} target="_blank" rel="noopener noreferrer" className="gym-proof-sheet" aria-label={`${p.title}: open it full size`}>
                    <img src={p.media.thumb || p.media.src} alt={p.media.alt} loading="lazy" decoding="async" />
                  </a>
                  <figcaption>
                    <strong {...ed(`copy.${p.slot}Label`)}>{p.title}</strong>
                    {p.caption && <span {...ed(`experience.${p.slot}Caption`)}>{p.caption}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section gym-work" id="gym-work" aria-labelledby="gym-work-title">
        <div className="container">
          <h2 id="gym-work-title" className="h-section" data-reveal {...ed("experience.workTitle")}>
            <Accent text={gym.workTitle} />
          </h2>
          {projects.length ? projects.map((p, i) => <ProjectRow key={p.id} project={p} index={i} />) : <p className="empty-note" {...ed("copy.workEmpty")}>{copy.workEmpty}</p>}
        </div>
      </section>

      <aside className="cta-band on-teal">
        <div className="container cta-band-inner">
          <p className="cta-band-title" {...ed("copy.projectCta")}>{copy.projectCta}</p>
          <Link href="/contact" className="btn btn--paper">
            <T k="copy.ctaButton">{copy.ctaButton}</T> <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </aside>
    </article>
  );
}
