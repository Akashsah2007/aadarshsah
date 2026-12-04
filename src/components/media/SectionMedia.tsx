import { useRef, type SyntheticEvent } from "react";
import type { MediaLite } from "./Media";
import { MediaPlayer, MissingMedia } from "./Media";
import { useAutoplay } from "./useAutoplay";
import { useRetry } from "./useRetry";

/*
 * Media placed in a site section from the admin. Nothing is ever cropped.
 *  - "fill": fills a frame already sized to the media's own ratio; video loops silently.
 *  - "ambient": shown whole inside a panel, video loops silently while on screen.
 *  - "player": the full player with controls, at the media's own ratio.
 */
export function SectionMedia({
  media,
  mode,
  maxHeight = "min(60vh, 520px)",
  priority = false,
}: {
  media: MediaLite;
  mode: "fill" | "ambient" | "player";
  maxHeight?: string;
  /** The first thing on screen: fetched straight away instead of lazily. */
  priority?: boolean;
}) {
  const { attempt, failed, onError: retry } = useRetry();
  if (mode === "player" || media.kind === "embed") {
    return <MediaPlayer media={media} maxHeight={maxHeight} showOpenLink={false} />;
  }
  if (failed) {
    // A video this browser can't play still shows its own frame.
    return media.kind === "video" && media.poster ? (
      <img className="section-media" src={media.poster} alt={media.alt} decoding="async" style={{ objectFit: "contain" }} />
    ) : (
      <MissingMedia />
    );
  }
  const fit = "contain";
  if (media.kind === "video") {
    return <AmbientVideo media={media} fit={fit} onError={retry} />;
  }
  // The original upload can be tens of megabytes; the downscaled preview looks the same at display size.
  const still = media.poster || media.src;
  return (
    <img
      key={attempt}
      className="section-media"
      src={still}
      srcSet={media.thumb ? `${media.thumb} 640w, ${still} ${Math.min(1600, Math.max(media.width, media.height) || 1600)}w` : undefined}
      sizes={media.thumb ? "(max-width: 45rem) 90vw, 50vw" : undefined}
      alt={media.alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      style={{ objectFit: fit }}
      onError={retry}
    />
  );
}

/* Muted loop that only plays while visible, and never under reduced motion. */
function AmbientVideo({ media, fit, onError }: { media: MediaLite; fit: "cover" | "contain"; onError: (e: SyntheticEvent<HTMLVideoElement>) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useAutoplay(ref, { threshold: 0.15 });
  return (
    <video
      ref={ref}
      className="section-media"
      src={media.src}
      poster={media.poster || undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={media.alt}
      style={{ objectFit: fit }}
      onError={onError}
    />
  );
}
