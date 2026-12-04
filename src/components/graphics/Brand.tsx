/* Aperture mark: six blades drawn by extending the edges of a hexagon. */

const C = 16;
const R_OUT = 13.2;
const R_IN = 5.4;

function bladeLines() {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return [C + R_IN * Math.cos(a), C + R_IN * Math.sin(a)] as const;
  });
  return pts.map(([x1, y1], i) => {
    const [x2, y2] = pts[(i + 1) % 6];
    // Extend the edge past the next vertex until it meets the outer circle.
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const fx = x1 - C;
    const fy = y1 - C;
    const b = fx * ux + fy * uy;
    const t = -b + Math.sqrt(b * b - (fx * fx + fy * fy - R_OUT * R_OUT));
    return `M${x1.toFixed(2)} ${y1.toFixed(2)}L${(x1 + ux * t).toFixed(2)} ${(y1 + uy * t).toFixed(2)}`;
  });
}

const BLADES = bladeLines().join("");

export function ApertureMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <circle cx="16" cy="16" r={R_OUT} fill="none" stroke="currentColor" strokeWidth="2" />
      <path d={BLADES} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      Visuals <span className="wordmark-by">by</span> Addy
    </span>
  );
}
