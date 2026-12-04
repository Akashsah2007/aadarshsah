import { useEffect, type RefObject } from "react";

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/*
 * Plays a video muted and on loop while it's on screen, and pauses it off screen.
 * React sets `muted` only as a property; phones also need the attribute or autoplay
 * silently does nothing. A viewer who pauses it themselves isn't overridden.
 */
export function useAutoplay(ref: RefObject<HTMLVideoElement | null>, { enabled = true, threshold = 0.35 } = {}) {
  useEffect(() => {
    const v = ref.current;
    if (!v || !enabled || reducedMotion()) return;
    v.muted = true;
    v.setAttribute("muted", "");
    let held = false;
    let ours = 0;
    const byViewer = () => performance.now() - ours > 400;
    const onPause = () => {
      if (byViewer() && !v.ended) held = true;
    };
    const onPlay = () => {
      if (byViewer()) held = false;
    };
    v.addEventListener("pause", onPause);
    v.addEventListener("play", onPlay);
    const io = new IntersectionObserver(
      ([e]) => {
        ours = performance.now();
        if (e.isIntersecting && !held) v.play().catch(() => {});
        else if (!e.isIntersecting) v.pause();
      },
      { threshold }
    );
    io.observe(v);
    return () => {
      io.disconnect();
      v.removeEventListener("pause", onPause);
      v.removeEventListener("play", onPlay);
    };
  }, [ref, enabled, threshold]);
}
