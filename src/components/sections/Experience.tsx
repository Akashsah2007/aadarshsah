import type { Experience as ExperienceContent, SiteCopy } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { WorkLoop } from "@/components/media/WorkLoop";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import type { ProjectCardData } from "@/lib/cards";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { Slate } from "@/components/site/Slate";
import { ratioOf } from "@/lib/format";
import { GYM_PATH, gymPeriod } from "@/lib/gym";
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
  const hasWork = projects.length > 0;
  const org = experience.organisation || experience.title;
  const subtitle = experience.organisation && experience.title ? experience.title : "";
  const duration = gymPeriod(experience);

  return (
    <section className="experience on-teal" id="experience" aria-labelledby="experience-title">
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
              <Link href={GYM_PATH} className="exp-box exp-see-work">
                See full work <ArrowRight aria-hidden="true" />
              </Link>
            )}
          </div>

          {(media || duration || letter || certificate) && (
            <div className="exp-side">
              {media && (
                <div className="exp-box exp-logo" style={{ "--r": ratioOf(media.width, media.height) ?? 1 } as React.CSSProperties}>
                  <SectionMedia media={media} mode="ambient" />
                </div>
              )}
              {duration && (
                <p className="exp-box exp-period">
                  <span className="sr-only">Duration: </span>
                  {duration}
                </p>
              )}
              {certificate && <ProofSheet title="Certificate" media={certificate} caption={experience.certificateCaption} />}
              {letter && <ProofSheet title="Proof of work" media={letter} caption={experience.letterCaption} />}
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
          <WorkLoop projects={projects} label="Work from the gym, moving" className="work-loop" />
        )}
      </div>
    </section>
  );
}

/* A scan of a document in a box of its own; tapping it opens it full size. */
function ProofSheet({ title, media, caption }: { title: string; media: MediaLite; caption: string }) {
  return (
    <figure className="exp-box exp-letter">
      <figcaption>{title}</figcaption>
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
      {caption && <small>{caption}</small>}
    </figure>
  );
}
