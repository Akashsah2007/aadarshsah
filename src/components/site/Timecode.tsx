import { useEffect, useRef } from "react";

/* A running camera timecode (HH:MM:SS:FF at 24 fps). Only ticks while on screen; static under reduced motion. */
export function Timecode({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const pad = (n: number) => String(n).padStart(2, "0");
    let id = 0;
    const tick = () => {
      const frames = Math.floor(((performance.now() - start) / 1000) * 24);
      const s = Math.floor(frames / 24);
      el.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(frames % 24)}`;
    };
    const io = new IntersectionObserver(([entry]) => {
      window.clearInterval(id);
      if (entry.isIntersecting) id = window.setInterval(tick, 1000 / 24);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, []);

  return (
    <span ref={ref} className={className} aria-hidden="true">
      00:00:00:00
    </span>
  );
}
