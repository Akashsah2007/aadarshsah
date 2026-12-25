import type { Experience as ExperienceContent, SiteCopy } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { WorkLoop } from "@/components/media/WorkLoop";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import type { ProjectCardData } from "@/lib/cards";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { Accent } from "@/components/site/Accent";
import { Slate } from "@/components/site/Slate";
import { ratioOf } from "@/lib/format";
import { GYM_PATH, gymName, gymPeriod } from "@/lib/gym";
import Link from "@/components/Link";
import { ArrowRight } from "lucide-react";

/* The teal chapter: one long collaboration — who it's with, what it covers, the work itself. */
export function Experience({
  experience,
  projects,
  copy,
  media,
  letter,
  certificate,
}: {
  experience: ExperienceContent;
  /** Every project marked as part of the collaboration. */
  projects: ProjectCardData[];
  copy: SiteCopy;
  media: MediaLite | null;
  letter: MediaLite | null;
  certificate: MediaLite | null;
}) {
  const socials = experience.socials.filter((s) => s.url);
  const name = gymName(experience);
  const facts = [
    { label: experience.period.trim() ? "Dates" : "Duration", value: gymPeriod(experience).replace(" –", "\u00a0–") },
    { label: "Projects", value: projects.length ? String(projects.length) : "" },
  ].filter((f) => f.value);

  return (
    <section className="experience on-teal" id="experience" aria-labelledby="experience-title">
      <div className="container">
        <Slate label={copy.experienceLabel} />

        {/* Laid out after the owner's sketch: name and services on the left; logo, dates and proof on the right. */}
        <div className="exp-card" data-reveal>
          <header className="exp-head">
            <h2 id="experience-title" className="exp-org t-display">
              {name}
            </h2>
            {experience.title && <p className="exp-sub">{experience.title}</p>}
            {experience.description && <p className="exp-desc">{experience.description}</p>}
          </header>

          {(media || facts.length > 0 || socials.length > 0 || letter || certificate) && (
            <aside className="exp-side" aria-label="At a glance">
              {media && (
                <div className="exp-logo" style={{ "--r": ratioOf(media.width, media.height) ?? 1 } as React.CSSProperties}>
                  <SectionMedia media={media} mode="ambient" />
                </div>
              )}
              {facts.length > 0 && (
                <dl className="exp-facts">
                  {facts.map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>{f.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {(certificate || letter) && (
                <div className="exp-proofs">
                  {certificate && <ProofSheet title="Certificate" media={certificate} caption={experience.certificateCaption} />}
                  {letter && <ProofSheet title="Proof of work" media={letter} caption={experience.letterCaption} />}
                </div>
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
            </aside>
          )}

          {experience.responsibilities.length > 0 && (
            <ul className="exp-services" aria-label="What I did">
              {experience.responsibilities.map((r) => (
                <li key={r.title}>
                  <h3>{r.title}</h3>
                  {r.text && <p>{r.text}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>

        {projects.length > 0 && (
          <div className="exp-work-head" data-reveal>
            <h3>
              <Accent text={experience.workTitle} />
            </h3>
            <Link href={GYM_PATH} className="btn btn--paper">
              See full work <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      {projects.length > 0 && <WorkLoop projects={projects} label="Work from the gym, moving" className="exp-loop" />}
    </section>
  );
}

/* A scan of a document; tapping it opens it full size. */
function ProofSheet({ title, media, caption }: { title: string; media: MediaLite; caption: string }) {
  return (
    <figure className="exp-proof">
      <a
        href={media.src}
        target="_blank"
        rel="noopener noreferrer"
        className="frame"
        style={{ "--r": ratioOf(media.width, media.height) ?? 0.75 } as React.CSSProperties}
        aria-label={`${title}: open it full size`}
      >
        <img
          src={media.thumb || media.src}
          alt={media.alt}
          loading="lazy"
          decoding="async"
          onError={(e) => ((e.currentTarget.closest("figure") as HTMLElement).hidden = true)}
        />
      </a>
      <figcaption>
        <strong>{title}</strong>
        {caption && <span>{caption}</span>}
      </figcaption>
    </figure>
  );
}
