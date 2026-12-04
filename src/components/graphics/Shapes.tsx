import type { CSSProperties, ReactNode } from "react";

/*
 * Soft "squircle" frame for portraits. The shape is a clip-path in
 * objectBoundingBox units, so it follows whatever ratio the photo has.
 * <ShapeDefs /> is mounted once by the site layout.
 */

// Superellipse-ish squircle in 0–1 units.
const SQUIRCLE = "M0,.5 C0,.08 .08,0 .5,0 C.92,0 1,.08 1,.5 C1,.92 .92,1 .5,1 C.08,1 0,.92 0,.5 Z";

export function ShapeDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
      <defs>
        <clipPath id="shape-squircle" clipPathUnits="objectBoundingBox">
          <path d={SQUIRCLE} />
        </clipPath>
        {/* Instagram's logo colours, used by <SocialIcon colored />. */}
        <linearGradient id="brand-instagram" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#feda75" />
          <stop offset=".25" stopColor="#fa7e1e" />
          <stop offset=".5" stopColor="#d62976" />
          <stop offset=".75" stopColor="#962fbf" />
          <stop offset="1" stopColor="#4f5bd5" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function SquircleFrame({
  ratio = 1,
  className = "",
  children,
}: {
  ratio?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`sq-frame ${className}`.trim()} style={{ "--vr": ratio } as CSSProperties}>
      <div className="sq-shape">{children}</div>
    </div>
  );
}
