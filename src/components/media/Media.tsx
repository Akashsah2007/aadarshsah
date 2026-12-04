import { useCallback, useEffect, useRef, useState } from "react";
import { ImageOff, Play } from "lucide-react";
import type { MediaLite } from "@/lib/types";
import { formatDuration, ratioOf } from "@/lib/format";
import { reducedMotion, useAutoplay } from "./useAutoplay";
import { useRetry } from "./useRetry";

export type { MediaLite };

const FALLBACK_RATIO = 4 / 3;

/* Shown in place of a photo or video whose file can't be loaded (deleted, or its storage is unavailable). */
export function MissingMedia({ compact = false }: { compact?: boolean }) {
  return (
    <span className="media-missing" role="img" aria-label="Media unavailable">
      <ImageOff aria-hidden="true" />
      {!compact && <small>Media unavailable</small>}
    </span>
  );
}

/* YouTube/Vimeo player address. Started by scrolling into view it's muted and loops (browsers block sound without a tap). */
function embedUrl(src: string, auto: boolean): string {
  let u: URL;
  try {
    u = new URL(src);
  } catch {
    return src;
  }
  u.searchParams.set("autoplay", "1");
  if (/youtube/.test(u.hostname)) {
    u.searchParams.set("rel", "0");
    u.searchParams.set("playsinline", "1");
    if (auto) {
      u.searchParams.set("mute", "1");
      u.searchParams.set("loop", "1");
      u.searchParams.set("playlist", u.pathname.split("/").pop() ?? "");
    }
  } else if (/vimeo/.test(u.hostname) && auto) {
    u.searchParams.set("muted", "1");
    u.searchParams.set("loop", "1");
  }
  return u.toString();
}

/** Ratio from stored metadata, or detected from the file's natural size once it loads. */
function useMediaRatio(media: MediaLite, onRatio?: (r: number) => void) {
  const [ratio, setRatio] = useState<number | null>(ratioOf(media.width, media.height));
  const report = useCallback(
    (w: number, h: number) => {
      if (ratio || !w || !h) return;
      setRatio(w / h);
      onRatio?.(w / h);
    },
    [ratio, onRatio]
  );
  return { ratio, report };
}

/* ---------- Thumbnail: still image, muted preview on hover for video ---------- */

export function MediaThumb({
  media,
  onRatio,
  priority = false,
  preview = true,
}: {
  media: MediaLite;
  onRatio?: (r: number) => void;
  priority?: boolean;
  preview?: boolean;
}) {
  const { ratio, report } = useMediaRatio(media, onRatio);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [previewing, setPreviewing] = useState(false);
  const { attempt, failed, onError: retry } = useRetry();
  // The preview <video> is only mounted after the first hover, so grids don't download clips.
  // Phones (no hover) keep the poster: streaming a full video per card in a grid is what made pages crawl.
  const [armed, setArmed] = useState(false);
  const still = media.poster || (media.kind === "image" ? media.src : "");
  const canPreview = preview && media.kind === "video" && !!media.src && !failed;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.setAttribute("muted", "");
    if (previewing) v.play().catch(() => {});
    else v.pause();
  }, [previewing, armed]);

  if (failed) {
    return (
      <div className="frame thumb" style={{ "--r": ratio ?? FALLBACK_RATIO } as React.CSSProperties}>
        <MissingMedia />
      </div>
    );
  }

  return (
    <div
      className="frame thumb"
      style={{ "--r": ratio ?? FALLBACK_RATIO } as React.CSSProperties}
      onPointerEnter={(e) => {
        if (!canPreview || e.pointerType !== "mouse") return;
        setArmed(true);
        setPreviewing(true);
      }}
      onPointerLeave={(e) => e.pointerType === "mouse" && setPreviewing(false)}
    >
      {still ? (
        <img
          key={attempt}
          onError={retry}
          src={media.thumb || still}
          // Phones and small grid cells take the ~640px thumbnail; large screens the full preview.
          srcSet={media.thumb ? `${media.thumb} 640w, ${still} ${Math.min(1600, Math.max(media.width, media.height) || 1600)}w` : undefined}
          sizes={media.thumb ? "(max-width: 45rem) 50vw, 33vw" : undefined}
          alt={media.alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onLoad={(e) => report(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
        />
      ) : media.kind === "video" ? (
        <video
          src={`${media.src}#t=0.5`}
          muted
          playsInline
          preload="metadata"
          aria-label={media.alt}
          onLoadedMetadata={(e) => report(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
          onError={retry}
        />
      ) : (
        <div className="thumb-empty" aria-hidden="true">
          <Play />
        </div>
      )}
      {canPreview && armed && (
        <video
          ref={videoRef}
          className={`thumb-preview${previewing ? " is-on" : ""}`}
          src={media.src}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
      )}
      {(media.kind === "video" || media.kind === "embed") && (
        <span className="thumb-play" aria-hidden="true">
          <Play />
        </span>
      )}
    </div>
  );
}

export function MediaBadges({ media }: { media: MediaLite }) {
  const dur = formatDuration(media.duration);
  if (!dur) return null;
  return (
    <span className="media-badges">
      <span>{dur}</span>
    </span>
  );
}

/* ---------- Full player: the complete work at its native ratio ---------- */

export function MediaPlayer({
  media,
  maxHeight = "min(78vh, 820px)",
  showOpenLink = true,
}: {
  media: MediaLite;
  maxHeight?: string;
  showOpenLink?: boolean;
}) {
  const { ratio, report } = useMediaRatio(media);
  // "auto" = started by scrolling into view (muted); "tap" = the viewer pressed play (with sound).
  const [embedOn, setEmbedOn] = useState<false | "auto" | "tap">(false);
  const { attempt, failed, onError: retry } = useRetry();
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const r = ratio ?? (media.kind === "image" ? null : 16 / 9);
  const glow = media.thumb || media.poster || (media.kind === "image" ? media.src : "");
  useAutoplay(videoRef, { enabled: media.kind === "video" && !failed });

  useEffect(() => {
    const el = frameRef.current;
    if (!el || media.kind !== "embed" || reducedMotion()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setEmbedOn((on) => on || "auto");
        io.disconnect();
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [media.kind]);

  return (
    <div
      className="player"
      style={{ "--r": r ?? FALLBACK_RATIO, "--maxh": maxHeight, ...(glow ? { "--ambient": `url("${glow}")` } : {}) } as React.CSSProperties}
      data-unknown={r ? undefined : ""}
      data-ambient={glow ? "" : undefined}
    >
      <div ref={frameRef} className={`frame${r ? "" : " frame--auto"}`}>
        {/* A video this browser can't play still shows its own frame rather than an empty placeholder. */}
        {failed && (media.kind === "video" && media.poster ? <img src={media.poster} alt={media.alt} decoding="async" /> : <MissingMedia />)}
        {media.kind === "image" && !failed && (
          <img
            key={attempt}
            // The ~1600px compressed preview looks the same on screen; "View full size" still opens the original.
            src={media.poster || media.src}
            srcSet={media.thumb ? `${media.thumb} 640w, ${media.poster || media.src} ${Math.min(1600, Math.max(media.width, media.height) || 1600)}w` : undefined}
            sizes={media.thumb ? "(max-width: 45rem) 100vw, 70vw" : undefined}
            alt={media.alt}
            decoding="async"
            onLoad={(e) => report(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
            onError={retry}
          />
        )}
        {media.kind === "video" && !failed && (
          <video
            ref={videoRef}
            src={media.src}
            poster={media.poster || undefined}
            controls
            muted
            loop
            playsInline
            // Fetched when it scrolls into view (autoplay starts it), so the page's photos load first.
            preload="none"
            aria-label={media.alt || "Project video"}
            onLoadedMetadata={(e) => report(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
            onError={retry}
          >
            Your browser can&apos;t play this video. <a href={media.src}>Download it instead.</a>
          </video>
        )}
        {media.kind === "embed" &&
          (embedOn ? (
            <iframe
              key={embedOn}
              src={embedUrl(media.src, embedOn === "auto")}
              title={media.alt || "Project video"}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          ) : (
            <button type="button" className="embed-facade" onClick={() => setEmbedOn("tap")} aria-label="Play video">
              {media.poster && (
                <img src={media.poster} alt="" loading="lazy" />
              )}
              <span className="embed-play">
                <Play />
                <span>Play</span>
              </span>
            </button>
          ))}
      </div>
      {showOpenLink && media.kind === "image" && media.src && !failed && (
        <a className="player-open" href={media.src} target="_blank" rel="noopener">
          View full size
        </a>
      )}
    </div>
  );
}
