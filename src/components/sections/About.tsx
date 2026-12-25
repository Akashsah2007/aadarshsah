import type { About as AboutContent } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { Accent } from "@/components/site/Accent";
import { paragraphs } from "@/lib/format";
import { StoryboardPlaceholder } from "@/components/graphics/StoryboardPlaceholder";
import { SquircleFrame } from "@/components/graphics/Shapes";
import { ed, slotMark } from "@/lib/edit";

/* Image left with display type crossing it, text right (the reference's "Hi There!" block). */
export function About({
  about,
  portrait,
}: {
  about: AboutContent;
  portrait: MediaLite | null;
}) {
  return (
    <section className="section about" id="about" aria-labelledby="about-title">
      <div className="container about-grid">
        <figure className="about-visual" data-reveal {...slotMark("about")}>
          <SquircleFrame className="about-photo" ratio={portrait?.width && portrait.height ? portrait.width / portrait.height : 4 / 5}>
            {portrait ? (
              <SectionMedia media={{ ...portrait, alt: portrait.alt || "Portrait" }} mode="fill" />
            ) : (
              <StoryboardPlaceholder />
            )}
          </SquircleFrame>
        </figure>

        <div className="about-copy titled" data-reveal style={{ "--d": 1 } as React.CSSProperties}>
          <h2 id="about-title" className="h-section" {...ed("about.title")}>
            <Accent text={about.title} />
          </h2>
          <div className="prose about-prose" {...ed("about.body", true)}>
            {paragraphs(about.body).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
