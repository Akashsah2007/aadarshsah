/*
 * About-section stand-in until a photo is uploaded: a storyboard sheet on the
 * designer's desk — six panels sketched in teal, a brass swatch strip, a type
 * specimen and printer's registration marks. The hero keeps the lens, so the
 * two halves of the practice each get their own drawing.
 */

const PANELS = [
  { x: 44, y: 92, kind: "wide" },
  { x: 212, y: 92, kind: "close" },
  { x: 44, y: 206, kind: "walk" },
  { x: 212, y: 206, kind: "type" },
  { x: 44, y: 320, kind: "sun" },
  { x: 212, y: 320, kind: "end" },
] as const;

function Sketch({ kind }: { kind: (typeof PANELS)[number]["kind"] }) {
  switch (kind) {
    case "wide":
      return (
        <>
          <path d="M0 74l34-30 22 18 30-34 58 46z" fill="#1e8a80" opacity=".55" />
          <circle cx="112" cy="22" r="9" fill="#f7c873" />
        </>
      );
    case "close":
      return (
        <>
          <circle cx="72" cy="40" r="22" fill="none" stroke="#00655f" strokeWidth="2" />
          <path d="M40 88c4-20 60-20 64 0" fill="none" stroke="#00655f" strokeWidth="2" />
          <path d="M98 14l16-8M104 30l18-2" stroke="#f08a3c" strokeWidth="1.5" />
        </>
      );
    case "walk":
      return (
        <>
          <path d="M0 70h144" stroke="#00655f" strokeOpacity=".4" />
          <path d="M48 70l10-26 10 26M58 44v-16" stroke="#00655f" strokeWidth="2" fill="none" />
          <circle cx="58" cy="22" r="6" fill="#00655f" />
          <path d="M84 36h40M114 28l10 8-10 8" stroke="#f08a3c" strokeWidth="1.5" fill="none" />
        </>
      );
    case "type":
      return (
        <>
          <text x="10" y="50" fontFamily="var(--font-display)" fontSize="38" fill="#00655f">
            Aa
          </text>
          <path d="M12 64h96M12 72h70" stroke="#00655f" strokeOpacity=".35" strokeWidth="3" />
          <rect x="112" y="18" width="18" height="18" fill="#f08a3c" />
        </>
      );
    case "sun":
      return (
        <>
          <path d="M0 64h144" stroke="#00655f" strokeOpacity=".5" />
          <path d="M44 64a28 28 0 0 1 56 0" fill="#f7c873" />
          <path d="M72 22v-10M44 32l-8-8M100 32l8-8" stroke="#f08a3c" strokeWidth="1.5" />
        </>
      );
    default:
      return (
        <>
          <text x="72" y="48" textAnchor="middle" fontFamily="var(--font-display)" fontSize="22" fill="#00655f" letterSpacing="2">
            THE END
          </text>
          <path d="M44 60h56" stroke="#f08a3c" strokeWidth="1.5" />
        </>
      );
  }
}

export function StoryboardPlaceholder() {
  return (
    <svg viewBox="0 0 400 500" className="storyboard-placeholder" role="img" aria-label="Storyboard illustration">
      <rect width="400" height="500" fill="#ede5d6" />
      <rect x="20" y="20" width="360" height="460" fill="#fcf9f3" stroke="#ddd1be" />
      <text x="44" y="62" fontFamily="var(--font-body)" fontSize="10" fontWeight="600" letterSpacing="2.4" fill="#00655f">
        STORYBOARD · SC 01
      </text>
      <text x="356" y="62" textAnchor="end" fontFamily="var(--font-body)" fontSize="10" letterSpacing="2" fill="#a04e10">
        SHEET 1/3
      </text>
      <path d="M44 74h312" stroke="#00655f" strokeOpacity=".25" />
      {PANELS.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <rect width="144" height="90" fill="#f6f1e7" stroke="#00655f" strokeOpacity=".45" />
          <svg width="144" height="90" overflow="hidden">
            <Sketch kind={p.kind} />
          </svg>
          <text y="104" fontFamily="var(--font-body)" fontSize="8" letterSpacing="1.6" fill="#4c5e5b">
            {`0${i + 1} — ${["WIDE", "CLOSE-UP", "TRACK", "TITLE", "GOLDEN HOUR", "END CARD"][i]}`}
          </text>
        </g>
      ))}
      {/* swatches */}
      <g transform="translate(44 436)">
        {["#00655f", "#1e8a80", "#f08a3c", "#f7c873", "#f6f1e7"].map((c, i) => (
          <rect key={c} x={i * 26} width="22" height="22" fill={c} stroke="#ddd1be" />
        ))}
      </g>
      {/* registration mark */}
      <g transform="translate(340 447)" stroke="#00655f" strokeOpacity=".6" fill="none">
        <circle r="9" />
        <path d="M-14 0h28M0 -14v28" />
      </g>
    </svg>
  );
}
