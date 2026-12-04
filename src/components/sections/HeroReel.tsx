import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import Link from "@/components/Link";
import type { ProjectCardData } from "@/lib/cards";
import { LensPlaceholder } from "@/components/graphics/LensPlaceholder";

const LENS_MS = 3000;
const HOLD_MS = 3400;

/*
 * The hero viewfinder before a portrait or reel is uploaded: the lens "powers
 * on", then the camera rolls through stills from the latest work — each
 * letterboxed at its own ratio, never cropped. Pauses off-screen; under reduced
 * motion it stays on the lens.
 */
export function HeroReel({ projects, onFrame }: { projects: ProjectCardData[]; onFrame: (p: ProjectCardData | null) => void }) {
  const frames = projects.filter((p) => p.cover && (p.cover.poster || p.cover.kind === "image")).slice(0, 6);
  const [index, setIndex] = useState(-1); // -1 = the lens
  const [visible, setVisible] = useState(true);
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible || frames.length < 2) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1 >= frames.length ? -1 : i + 1)), index < 0 ? LENS_MS : HOLD_MS);
    return () => window.clearTimeout(t);
  }, [index, visible, reduced, frames.length]);

  useEffect(() => {
    onFrame(index >= 0 ? frames[index] : null);
    // frames is derived from props; index drives the change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  return (
    <div className="hero-reel-frames" ref={ref}>
      <div className={`hero-reel-frame hero-reel-frame--lens${index < 0 ? " is-on" : ""}`}>
        <LensPlaceholder id="lph" animated />
      </div>
      {frames.map((p, i) => {
        const near = i === index || i === index + 1 || (index < 0 && i === 0);
        const c = p.cover!;
        return (
          <div key={p.id} className={`hero-reel-frame${i === index ? " is-on" : ""}`} aria-hidden={i !== index}>
            {near && (
              <>
                {/* A soft, darkened copy fills the frame around the whole, uncropped still. */}
                <img className="hero-reel-ambient" src={c.thumb || c.poster || c.src} alt="" aria-hidden="true" decoding="async" onError={(e) => (e.currentTarget.hidden = true)} />
                <img
                  className="hero-reel-still"
                  src={c.thumb || c.poster || c.src}
                  alt={i === index ? c.alt || p.title : ""}
                  decoding="async"
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* "Now showing" under the viewfinder, linking to the piece on screen. */
export function NowShowing({ project }: { project: ProjectCardData | null }) {
  // Reserve the line before the first still arrives, so nothing below shifts.
  if (!project) return <div className="hero-now hero-now--idle" aria-hidden="true" />;
  return (
    <Link href={project.href} className="hero-now" key={project.id}>
      <span className="hero-now-label">Now showing</span>
      <strong>{project.title}</strong>
      <small>{project.categoryLabel}</small>
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}
