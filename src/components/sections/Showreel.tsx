import { useEffect, useRef, useState } from "react";
import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import type { Showreel as ShowreelContent } from "@/lib/content-types";
import { MissingMedia, type MediaLite } from "@/components/media/Media";
import { useRetry } from "@/components/media/useRetry";
import { SectionMedia } from "@/components/media/SectionMedia";
import { WorkLoop } from "@/components/media/WorkLoop";
import { Slate } from "@/components/site/Slate";
import { Accent } from "@/components/site/Accent";
import type { ProjectCardData } from "@/lib/cards";
import { formatDuration, ratioOf } from "@/lib/format";

/*
 * The screening room right after the hero. The reel plays by itself as a silent
 * loop while it's on screen (sound is one tap away), at its own ratio, with a
 * soft glow of its own colours around it. A moving strip of work slides
 * left to right underneath. Until a reel is uploaded the hero viewfinder rolls
 * stills from the work instead, so this section stays hidden.
 */
export function Showreel({
  showreel,
  media,
  projects,
}: {
  showreel: ShowreelContent;
  media: MediaLite | null;
  projects: ProjectCardData[];
}) {
  if (!media) return null;
  const duration = formatDuration(media.duration);
  const withCover = projects.filter((p) => p.cover);
  const glow = media.thumb || media.poster || (media.kind === "image" ? media.src : "");

  return (
    <section className="showreel on-teal" id="showreel" aria-labelledby="showreel-title">
      {glow && <span className="showreel-glow" style={{ backgroundImage: `url("${glow}")` }} aria-hidden="true" />}
      <div className="container">
        <header className="showreel-head" data-reveal>
          <Slate label={showreel.label} />
          <h2 id="showreel-title" className="h-section">
            <Accent text={showreel.title} />
          </h2>
          {duration && <p className="showreel-facts">{duration}</p>}
        </header>
        <div className="showreel-stage" data-reveal style={{ "--r": ratioOf(media.width, media.height) ?? 16 / 9 } as React.CSSProperties}>
          {media.kind === "video" ? <ReelPlayer media={media} /> : <SectionMedia media={media} mode="player" maxHeight="min(70vh, 640px)" />}
        </div>
        {showreel.caption && <p className="showreel-caption">{showreel.caption}</p>}
        {/* Slides left to right, underneath the reel. */}
        {withCover.length > 0 && <WorkLoop reverse projects={withCover} label="More work, moving" className="work-loop" />}
      </div>
    </section>
  );
}

function ReelPlayer({ media }: { media: MediaLite }) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const { failed, onError: retry } = useRetry();
  // If the viewer pauses it themselves, scrolling shouldn't restart it.
  const heldByViewer = useRef(false);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ratio = ratioOf(media.width, media.height) ?? 16 / 9;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // React sets the `muted` property but not the attribute; mobile browsers require the
    // attribute to be present at play() time (autoplaying muted) or it silently does nothing.
    v.muted = muted;
    if (muted) v.setAttribute("muted", "");
    else v.removeAttribute("muted");
  }, [muted]);

  useEffect(() => {
    const el = frame.current;
    const v = video.current;
    if (!el || !v || reduced) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !heldByViewer.current) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      heldByViewer.current = false;
      v.play().catch(() => {});
    } else {
      heldByViewer.current = true;
      v.pause();
    }
  };

  if (failed) {
    return (
      <div ref={frame} className="reel" style={{ "--r": ratio } as React.CSSProperties}>
        {media.poster ? <img className="reel-poster" src={media.poster} alt={media.alt || "Showreel"} decoding="async" /> : <MissingMedia />}
      </div>
    );
  }

  return (
    <div ref={frame} className="reel" style={{ "--r": ratio } as React.CSSProperties}>
      <video
        onError={retry}
        ref={video}
        src={media.src}
        poster={media.poster || undefined}
        muted={muted}
        loop
        playsInline
        preload="none"
        aria-label={media.alt || "Showreel"}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={toggle}
      />
      <div className="reel-controls">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause the reel" : "Play the reel"}>
          {playing ? <Pause /> : <Play />}
        </button>
        <button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Turn sound off"}>
          {muted ? <VolumeX /> : <Volume2 />}
          <span>{muted ? "Sound on" : "Sound off"}</span>
        </button>
        <button type="button" onClick={() => video.current?.requestFullscreen?.().catch(() => {})} aria-label="Full screen" className="reel-full">
          <Maximize />
        </button>
      </div>
    </div>
  );
}
