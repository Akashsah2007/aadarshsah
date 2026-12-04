import type { Experience as ExperienceContent, SiteCopy } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { WorkLoop } from "@/components/media/WorkLoop";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import type { ProjectCardData } from "@/lib/cards";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { Slate } from "@/components/site/Slate";
import { ratioOf } from "@/lib/format";
import { ArrowRight } from "lucide-react";

/* The teal chapter: one long collaboration — who it's with, what it covers, the work itself. */
export function Experience({
  experience,
  projects,
  copy,
  media,
  letter,
}: {
  experience: ExperienceContent;
  /** Every project marked as part of the collaboration. */
  projects: ProjectCardData[];
  copy: SiteCopy;
  media: MediaLite | null;
  letter: MediaLite | null;
}) {
  const socials = experience.socials.filter((s) => s.url);
  const letterRatio = letter ? (ratioOf(letter.width, letter.height) ?? 0.75) : 0.75;
  const hasWork = projects.length > 0;
  const org = experience.organisation || experience.title;
  const subtitle = experience.organisation && experience.title ? experience.title : "";
  const duration = experience.period || (experience.months > 0 ? `${experience.months} months` : "");

  return (
    <section className="experience on-teal" id="experience" aria-labelledby="experience-title">
      <div className="perfs" aria-hidden="true" />
      <div className="container">
        <Slate label={copy.experienceLabel} />

        {/* Laid out after the owner's sketch: name, services and "see full work" on the left; logo and dates on the right. */}
        <div className="exp-card" data-reveal>
          <div className="exp-main">
            {org && (
              <h2 id="experience-title" className="exp-box exp-org">
                {org}
              </h2>
            )}
            {experience.responsibilities.length > 0 && (
              <div className="exp-services">
                <h3>Services</h3>
                <ul className="exp-box">
                  {experience.responsibilities.map((r) => (
                    <li key={r.title}>
                      {r.title}
                      {r.text && <small>{r.text}</small>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {hasWork && (
              <a href="#experience-work" className="exp-box exp-see-work">
                See full work <ArrowRight aria-hidden="true" />
              </a>
            )}
          </div>

          {(media || duration || letter) && (
            <div className="exp-side">
              {media && (
                <div className="exp-box exp-logo">
                  <SectionMedia media={media} mode="ambient" />
                </div>
              )}
              {duration && (
                <p className="exp-box exp-period">
                  <span className="sr-only">Duration: </span>
                  {duration}
                </p>
              )}
              {letter && (
                <figure className="exp-box exp-letter">
                  <figcaption>Proof of work</figcaption>
                  <a
                    href={letter.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="frame"
                    style={{ "--r": letterRatio } as React.CSSProperties}
                    aria-label="Open the proof-of-work letter full size"
                  >
                    <img
                      src={letter.thumb || letter.src}
                      alt={letter.alt}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => ((e.currentTarget.closest("figure") as HTMLElement).hidden = true)}
                    />
                  </a>
                  {experience.letterCaption && <small>{experience.letterCaption}</small>}
                </figure>
              )}
            </div>
          )}
        </div>

        {(subtitle || experience.description || socials.length > 0) && (
          <div className="exp-story" data-reveal>
            {subtitle && <p className="exp-sub">{subtitle}</p>}
            {experience.description && <p className="exp-desc">{experience.description}</p>}
            {socials.length > 0 && (
              <ul className="social-row">
                {socials.map((s) => (
                  <li key={s.platform}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_LABELS[s.platform]}>
                      <SocialIcon platform={s.platform} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {hasWork && (
          <div id="experience-work">
            <WorkLoop projects={projects} label="Work from the collaboration, moving" className="work-loop" />
          </div>
        )}

      </div>
      <div className="perfs perfs--bottom" aria-hidden="true" />
    </section>
  );
}
