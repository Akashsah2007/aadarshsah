import type { About as AboutContent, SiteCopy, Social } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { Accent } from "@/components/site/Accent";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { paragraphs } from "@/lib/format";
import { StoryboardPlaceholder } from "@/components/graphics/StoryboardPlaceholder";
import { SocialIcon } from "@/components/graphics/SocialIcon";
import { Slate } from "@/components/site/Slate";
import { SquircleFrame } from "@/components/graphics/Shapes";
import { handleFromUrl } from "@/lib/format";

/* Image left with display type crossing it, text right (the reference's "Hi There!" block). */
export function About({
  about,
  portrait,
  socials,
  copy,
}: {
  about: AboutContent;
  portrait: MediaLite | null;
  socials: Social[];
  copy: SiteCopy;
}) {
  const live = socials.filter((s) => s.url);

  return (
    <section className="section about" id="about" aria-labelledby="about-title">
      <div className="container about-grid">
        <figure className="about-visual" data-reveal>
          <SquircleFrame className="about-photo" ratio={portrait?.width && portrait.height ? portrait.width / portrait.height : 4 / 5}>
            {portrait ? (
              <SectionMedia media={{ ...portrait, alt: portrait.alt || "Portrait" }} mode="fill" />
            ) : (
              <StoryboardPlaceholder />
            )}
          </SquircleFrame>
        </figure>

        <div className="about-copy titled" data-reveal style={{ "--d": 1 } as React.CSSProperties}>
          <Slate label={copy.aboutLabel} />
          <h2 id="about-title" className="h-section">
            <Accent text={about.title} />
          </h2>
          <div className="prose about-prose">
            {paragraphs(about.body).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          {live.length > 0 && (
            <div className="about-follow">
              <p className="meta">{copy.aboutFollow}</p>
              <ul>
                {live.map((s) => (
                  <li key={s.platform}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="social-chip">
                      <span className="social-chip-icon">
                        <SocialIcon platform={s.platform} />
                      </span>
                      <span>
                        <strong>{handleFromUrl(s.url)}</strong>
                        <small>{SOCIAL_LABELS[s.platform]}</small>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
