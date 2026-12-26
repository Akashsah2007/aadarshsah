import Link from "@/components/Link";
import { ArrowRight } from "lucide-react";
import type { SiteContent } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { LensPlaceholder } from "@/components/graphics/LensPlaceholder";
import { SquircleFrame } from "@/components/graphics/Shapes";
import { ed, slotMark } from "@/lib/edit";
import { T } from "@/components/site/T";

function splitName(greeting: string, name: string) {
  return { lead: greeting.trim(), name: `${name.trim()}.`.replace(/\.\.$/, ".") };
}

export function Hero({
  content,
  portrait,
}: {
  content: SiteContent;
  portrait: MediaLite | null;
}) {
  const { profile, copy } = content;
  const { lead, name } = splitName(profile.greeting, profile.name);
  const portraitRatio = portrait?.width && portrait.height ? portrait.width / portrait.height : 4 / 5;

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="hero-ghost t-display" aria-hidden="true">
            Addy
          </span>
          <h1 id="hero-title" className="hero-title t-display">
            <span {...ed("profile.greeting")}>{lead}</span> <span className="hero-name" {...ed("profile.name")}>{name}</span>
          </h1>
          <p className="hero-intro" {...ed("profile.intro")}>{profile.intro}</p>
          <p className="hero-tagline">
            <span className="hero-tagline-rule" aria-hidden="true" />
            <T k="profile.tagline">{profile.tagline}</T>
          </p>

          <div className="hero-cta">
            <Link href="/work" className="btn">
              <T k="copy.heroPrimaryCta">{copy.heroPrimaryCta}</T> <ArrowRight />
            </Link>
            <Link href="/contact" className="btn btn--ghost" {...ed("copy.heroSecondaryCta")}>
              {copy.heroSecondaryCta}
            </Link>
          </div>
        </div>

        <figure className="hero-portrait" {...slotMark("profile")}>
          {/* The owner's photo, still and whole: the squircle follows its own ratio. The tab icon's portrait stands in until one is uploaded. */}
          <div className="viewfinder">
            <SquircleFrame ratio={portrait ? portraitRatio : 4 / 5}>
              <div className="viewfinder-image">
                {portrait ? (
                  <SectionMedia media={{ ...portrait, alt: portrait.alt || profile.name }} mode="fill" priority />
                ) : (
                  <LensPlaceholder />
                )}
              </div>
            </SquircleFrame>
          </div>
        </figure>
      </div>

    </section>
  );
}
