import { ArrowRight } from "lucide-react";
import type { Experience, SiteCopy } from "@/lib/content-types";
import type { ProjectCardData } from "@/lib/cards";
import type { MediaLite } from "@/components/media/Media";
import { MediaThumb } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { WorkLoop } from "@/components/media/WorkLoop";
import { Slate } from "@/components/site/Slate";
import Link from "@/components/Link";
import { GYM_PATH, gymName, gymPeriod } from "@/lib/gym";
import { ratioOf } from "@/lib/format";

/* The teal chapter on the home page: a short introduction to the gym work, which has a page of its own. */
export function GymTeaser({
  experience,
  projects,
  copy,
  logo,
}: {
  experience: Experience;
  /** Every project marked as part of the gym collaboration. */
  projects: ProjectCardData[];
  copy: SiteCopy;
  logo: MediaLite | null;
}) {
  const name = gymName(experience);
  const period = gymPeriod(experience);
  const lead = projects.find((p) => p.featured && p.cover) ?? projects.find((p) => p.cover);
  const ratio = lead?.cover ? (ratioOf(lead.cover.width, lead.cover.height) ?? 16 / 9) : 16 / 9;

  return (
    <section className="experience gym-teaser on-teal" id="experience" aria-labelledby="experience-title">
      <div className="perfs" aria-hidden="true" />
      <div className="container">
        <div className={`gym-teaser-grid${lead ? "" : " gym-teaser-grid--solo"}`}>
          <div className="gym-teaser-copy" data-reveal>
            <Slate label={copy.experienceLabel} />
            <div className="gym-name">
              {logo && (
                <div className="gym-logo">
                  <SectionMedia media={logo} mode="ambient" />
                </div>
              )}
              <h2 id="experience-title" className="h-section">
                {name}
              </h2>
            </div>
            {period && <p className="gym-period">{period}</p>}
            {experience.title && <p className="gym-tagline">{experience.title}</p>}
            {experience.description && <p className="gym-desc">{experience.description}</p>}
            {experience.responsibilities.length > 0 && (
              <ul className="gym-chips" aria-label="What I did">
                {experience.responsibilities.map((r) => (
                  <li key={r.title}>{r.title}</li>
                ))}
              </ul>
            )}
            <Link href={GYM_PATH} className="btn btn--paper">
              See the gym work <ArrowRight aria-hidden="true" />
            </Link>
          </div>

          {lead?.cover && (
            <div className="gym-lead" style={{ "--r": ratio } as React.CSSProperties} data-reveal>
              <Link href={lead.href} aria-label={`Open ${lead.title}`}>
                <MediaThumb media={lead.cover} />
                <span className="gym-lead-caption">
                  <small>{lead.type || lead.categoryLabel}</small>
                  <strong>{lead.title}</strong>
                </span>
              </Link>
            </div>
          )}
        </div>

        {/* A loop of one or two pieces would only repeat itself. */}
        {projects.length > 2 && <WorkLoop projects={projects} label="Work from the gym, moving" className="work-loop" />}
      </div>
      <div className="perfs perfs--bottom" aria-hidden="true" />
    </section>
  );
}
