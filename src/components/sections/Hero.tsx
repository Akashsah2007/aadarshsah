import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import { ArrowRight } from "lucide-react";
import type { SiteContent } from "@/lib/content-types";
import type { MediaLite } from "@/components/media/Media";
import { SectionMedia } from "@/components/media/SectionMedia";
import { SOCIAL_LABELS } from "@/lib/content-types";
import { handleFromUrl } from "@/lib/format";
import type { ProjectCardData } from "@/lib/cards";
import { HeroReel, NowShowing } from "./HeroReel";
import { SquircleFrame } from "@/components/graphics/Shapes";
import { CATEGORIES } from "@/lib/categories";

function splitName(greeting: string, name: string) {
  return { lead: greeting.trim(), name: `${name.trim()}.`.replace(/\.\.$/, ".") };
}

export function Hero({
  content,
  portrait,
  counts,
  projects,
}: {
  content: SiteContent;
  portrait: MediaLite | null;
  counts: Record<string, number>;
  projects: ProjectCardData[];
}) {
  const { profile, contact, services, copy } = content;
  const { lead, name } = splitName(profile.greeting, profile.name);
  const portraitRatio = portrait?.width && portrait.height ? portrait.width / portrait.height : 4 / 5;
  // The lens animation and timecode rest while the hero is scrolled away.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("is-offscreen", !e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const social = contact.socials.find((s) => s.url);
  const [showing, setShowing] = useState<ProjectCardData | null>(null);
  // Featured work first in the viewfinder.
  const reelProjects = [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)];

  const facts: { label: string; value: string; href?: string }[] = [];
  if (contact.email) facts.push({ label: "Email", value: contact.email, href: `mailto:${contact.email}` });
  if (social) facts.push({ label: SOCIAL_LABELS[social.platform], value: handleFromUrl(social.url), href: social.url });
  if (facts.length < 2 && profile.location) facts.push({ label: "Based in", value: profile.location });

  return (
    <section className="hero" aria-labelledby="hero-title" ref={ref}>
      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="hero-ghost t-display" aria-hidden="true">
            Addy
          </span>
          <h1 id="hero-title" className="hero-title t-display">
            <span>{lead}</span> <span className="hero-name">{name}</span>
          </h1>
          <p className="hero-intro">{profile.intro}</p>
          <p className="hero-tagline">
            <span className="hero-tagline-rule" aria-hidden="true" />
            {profile.tagline}
          </p>
          <p className="hero-desc">{profile.description}</p>

          {/* Real contact details only — no filler when none are set yet. */}
          {facts.length > 0 && (
            <dl className="hero-facts">
              {facts.slice(0, 2).map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.href ? <a href={f.href}>{f.value}</a> : f.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="hero-cta">
            <Link href="/work" className="btn">
              {copy.heroPrimaryCta} <ArrowRight />
            </Link>
            <Link href="/contact" className="btn btn--ghost">
              {copy.heroSecondaryCta}
            </Link>
          </div>
        </div>

        <figure className="hero-portrait">
          {/* A soft squircle that follows the photo's own ratio, ringed by a thin outline. */}
          <div className="viewfinder">
            <SquircleFrame ratio={portrait ? portraitRatio : 4 / 5}>
              <div className="viewfinder-image">
                {portrait ? (
                  <SectionMedia media={{ ...portrait, alt: portrait.alt || profile.name }} mode="fill" priority />
                ) : (
                  <HeroReel projects={reelProjects} onFrame={setShowing} />
                )}
              </div>
            </SquircleFrame>
          </div>
          {!portrait && <NowShowing project={showing} />}
        </figure>
      </div>

      <nav className="container discipline-index" aria-label="Disciplines">
        {CATEGORIES.map((c) => {
          const d = services.disciplines.find((x) => x.slug === c.slug);
          const n = counts[c.slug] ?? 0;
          return (
            <Link key={c.slug} href={`/work/${c.slug}`} className="di-item" data-tone={c.tone}>
              <span className="di-text">
                <strong>{d?.title ?? c.label}</strong>
                <small>{n ? `${n} project${n === 1 ? "" : "s"}` : (d?.tagline ?? "View work")}</small>
              </span>
              <ArrowRight className="di-arrow" aria-hidden="true" />
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
