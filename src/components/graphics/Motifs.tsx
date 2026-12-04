import type { CategorySlug } from "@/lib/categories";

/*
 * One visual signature per discipline, drawn from the tools of each craft:
 * a camera monitor, an edit timeline, a motion graph editor and a print
 * artboard. Lines use currentColor; highlights use --accent (brass on paper,
 * champagne on teal) so each panel can recolour them.
 */

const accent = "var(--accent, var(--brass))";
const mono = { fontFamily: "var(--font-body)", fontWeight: 600 } as const;

/* ---------- Videography: camera monitor ---------- */

function Monitor() {
  return (
    <>
      <rect x="10" y="8" width="220" height="134" rx="4" stroke="currentColor" strokeOpacity=".3" />
      <rect x="18" y="16" width="204" height="118" rx="1.5" fill="currentColor" fillOpacity=".05" />
      {/* the shot */}
      <circle cx="158" cy="60" r="11" fill={accent} fillOpacity=".9" />
      <circle cx="158" cy="60" r="20" fill={accent} fillOpacity=".12" />
      <path d="M18 104 L58 76 L84 90 L118 62 L148 84 L180 70 L222 94 V134 H18Z" fill="currentColor" fillOpacity=".14" />
      <path d="M18 120 Q72 98 124 112 T222 106 V134 H18Z" fill="currentColor" fillOpacity=".26" />
      {/* guides */}
      <g stroke="currentColor" strokeOpacity=".2" strokeDasharray="2 4">
        <path d="M86 16v118M154 16v118M18 55h204M18 95h204" />
      </g>
      <path d="M26 34V24h10M204 24h10v10M214 116v10h-10M36 126H26v-10" stroke="currentColor" strokeWidth="2" />
      <path d="M108 70v-6h6M126 64h6v6M132 84v6h-6M114 90h-6v-6" stroke={accent} strokeWidth="1.6" />
      {/* HUD */}
      <circle cx="34" cy="30" r="2.8" fill="var(--rec)" />
      <text x="40" y="33" fontSize="7.5" fill="currentColor" letterSpacing="1" style={mono}>REC</text>
      <text x="120" y="33" fontSize="7.5" fill="currentColor" textAnchor="middle" letterSpacing="1" style={mono}>00:01:24:12</text>
      <rect x="190" y="27" width="14" height="7" rx="1.2" stroke="currentColor" />
      <rect x="191.8" y="28.8" width="8" height="3.4" fill="currentColor" />
      <path d="M205.5 29.5v2.4" stroke="currentColor" strokeWidth="1.4" />
      <text x="26" y="124" fontSize="6.5" fill="currentColor" fillOpacity=".8" letterSpacing=".8" style={mono}>ISO 800  1/48  F2.8  5600K</text>
      {/* audio meters */}
      <g>
        {[0, 1].map((ch) =>
          Array.from({ length: 9 }, (_, i) => (
            <rect
              key={`${ch}-${i}`}
              x={200 + ch * 7}
              y={110 - i * 7}
              width="5"
              height="5"
              fill={i > 6 ? "var(--rec)" : accent}
              fillOpacity={i < (ch ? 5 : 6) ? 0.9 : 0.15}
            />
          ))
        )}
      </g>
    </>
  );
}

/* ---------- Video editing: edit timeline ---------- */

const WAVE = [5, 9, 4, 12, 8, 15, 6, 11, 17, 10, 5, 14, 7, 12, 16, 6, 9, 13, 7, 11, 15, 8, 4, 10, 13, 7, 14, 6, 9, 12, 5, 8, 11, 6];

function wavePath(cx: number, x0: number, step: number, scale: number) {
  const top = WAVE.map((h, i) => `${i ? "L" : "M"}${(x0 + i * step).toFixed(1)} ${(cx - (h * scale) / 2).toFixed(1)}`).join("");
  const bottom = [...WAVE]
    .reverse()
    .map((h, i) => `L${(x0 + (WAVE.length - 1 - i) * step).toFixed(1)} ${(cx + (h * scale) / 2).toFixed(1)}`)
    .join("");
  return `${top}${bottom}Z`;
}

function Clip({ x, y, w, h, thumbs = true, fill = 0.12 }: { x: number; y: number; w: number; h: number; thumbs?: boolean; fill?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="1.5" fill="currentColor" fillOpacity={fill} stroke="currentColor" strokeOpacity=".55" />
      {thumbs &&
        Array.from({ length: Math.floor((w - 4) / 15) }, (_, i) => (
          <rect key={i} x={x + 2 + i * 15} y={y + 2} width="13" height={h - 4} rx="1" fill="currentColor" fillOpacity={0.18 + (i % 3) * 0.08} />
        ))}
    </g>
  );
}

function Timeline() {
  return (
    <>
      {/* ruler, in/out range, markers */}
      <rect x="70" y="12" width="80" height="9" fill={accent} fillOpacity=".22" />
      <path d="M40 21h192" stroke="currentColor" strokeOpacity=".5" />
      {Array.from({ length: 25 }, (_, i) => (
        <path key={i} d={`M${40 + i * 8} 21v${i % 4 === 0 ? -6 : -3}`} stroke="currentColor" strokeOpacity=".5" />
      ))}
      <g fontSize="6" fill="currentColor" fillOpacity=".7" style={mono}>
        <text x="40" y="10">00:00</text>
        <text x="104" y="10">00:08</text>
        <text x="168" y="10">00:16</text>
      </g>
      <path d="M88 15l3 3-3 3-3-3zM196 15l3 3-3 3-3-3z" fill={accent} />
      {/* track headers */}
      <g fontSize="7" fill="currentColor" fillOpacity=".75" letterSpacing=".6" style={mono}>
        <text x="10" y="37">V2</text>
        <text x="10" y="61">V1</text>
        <text x="10" y="91">A1</text>
        <text x="10" y="117">A2</text>
      </g>
      <path d="M34 26v116" stroke="currentColor" strokeOpacity=".2" />
      {/* video */}
      <rect x="72" y="28" width="46" height="13" rx="1.5" fill={accent} fillOpacity=".85" />
      <text x="78" y="37" fontSize="6" fill="var(--motif-on-accent, #fff)" letterSpacing="1" style={mono}>TITLE</text>
      <Clip x={40} y={48} w={58} h={18} />
      <Clip x={101} y={48} w={46} h={18} />
      <Clip x={150} y={48} w={82} h={18} />
      <rect x="141" y="48" width="18" height="18" fill={accent} fillOpacity=".35" />
      <path d="M141 48l18 18M159 48l-18 18" stroke={accent} strokeWidth="1.2" />
      {/* audio */}
      <rect x="40" y="76" width="192" height="22" rx="1.5" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".3" />
      <path d={wavePath(87, 42, 5.6, 1)} fill={accent} fillOpacity=".7" />
      <rect x="40" y="104" width="192" height="20" rx="1.5" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".3" />
      <path d={wavePath(114, 42, 5.6, 0.55)} fill="currentColor" fillOpacity=".4" />
      {/* playhead */}
      <path d="M128 18v124" stroke="var(--rec)" strokeWidth="1.4" />
      <path d="M123 12h10v5l-5 4-5-4z" fill="var(--rec)" />
    </>
  );
}

/* ---------- Motion graphics: graph editor + onion skin ---------- */

const ease = (t: number) => t * t * (3 - 2 * t);
const ONION = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  return { x: 36 + 168 * ease(t), o: 0.12 + 0.1 * i };
});

function bez(t: number, p0: number, p1: number, p2: number, p3: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function Graph() {
  const cur = { x: bez(0.5, 32, 104, 140, 212), y: bez(0.5, 134, 134, 58, 58) };
  return (
    <>
      {/* motion path with onion-skinned frames, spaced by the easing */}
      <path d="M36 26H204" stroke="currentColor" strokeOpacity=".3" strokeDasharray="2 3" />
      {ONION.map((p, i) => (
        <circle key={i} cx={p.x} cy="26" r="6.5" fill={i === 8 ? accent : "none"} stroke={i === 8 ? "none" : "currentColor"} strokeOpacity={p.o} />
      ))}
      {ONION.map((p, i) => (
        <path key={`t${i}`} d={`M${p.x} 36v4`} stroke="currentColor" strokeOpacity=".45" />
      ))}
      {/* graph */}
      <rect x="32" y="50" width="180" height="88" fill="currentColor" fillOpacity=".04" />
      <g stroke="currentColor" strokeOpacity=".14">
        <path d="M32 72h180M32 94h180M32 116h180M77 50v88M122 50v88M167 50v88" />
      </g>
      <path d="M32 50v88h180" stroke="currentColor" strokeOpacity=".5" />
      <path d="M32 134H104M212 58H140" stroke="currentColor" strokeOpacity=".7" strokeDasharray="3 2.5" />
      <circle cx="104" cy="134" r="3.6" fill="var(--motif-screen, var(--paper-hi))" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="140" cy="58" r="3.6" fill="var(--motif-screen, var(--paper-hi))" stroke="currentColor" strokeWidth="1.3" />
      <path d="M32 134C104 134 140 58 212 58" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 128l6 6-6 6-6-6zM212 52l6 6-6 6-6-6z" fill={accent} />
      <path d={`M${cur.x} 50v88`} stroke="var(--rec)" strokeWidth="1.2" strokeDasharray="3 2" />
      <circle cx={cur.x} cy={cur.y} r="3" fill="var(--rec)" />
      <g fontSize="6.5" fill="currentColor" fillOpacity=".7" style={mono}>
        <text x="32" y="147">0f</text>
        <text x="212" y="147" textAnchor="end">24f</text>
        <text x="122" y="147" textAnchor="middle">EASE IN-OUT</text>
      </g>
    </>
  );
}

/* ---------- Graphic design: artboard ---------- */

const SPIRAL = "M50 104A74 74 0 0 1 124 30A46 46 0 0 1 170 76A28 28 0 0 1 142 104A18 18 0 0 1 124 86A10 10 0 0 1 134 76";

function Artboard() {
  return (
    <>
      <g stroke="currentColor" strokeWidth="1">
        <path d="M36 6v8M26 16h8M186 6v8M196 16h-8M36 144v-8M26 134h8M186 144v-8M196 134h-8" />
      </g>
      <rect x="36" y="16" width="150" height="118" fill="currentColor" fillOpacity=".04" stroke="currentColor" strokeWidth="1.2" />
      <g stroke="currentColor" strokeOpacity=".12">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={44 + i * 23.5} y="22" width="18" height="106" fill="none" />
        ))}
      </g>
      <text x="48" y="98" fontSize="54" fontWeight="800" fill="currentColor" letterSpacing="-2" style={{ fontFamily: "var(--font-heading)" }}>
        Aa
      </text>
      {/* golden-ratio construction over the type */}
      <g stroke={accent} strokeOpacity=".55" strokeWidth=".8">
        <rect x="50" y="30" width="120" height="74" fill="none" />
        <path d="M124 30v74M124 76h46M142 76v28M124 86h18M134 76v10" />
      </g>
      <path d={SPIRAL} stroke={accent} strokeWidth="1.6" />
      {/* pen tool */}
      <path d="M48 124C78 104 118 138 172 116" stroke="currentColor" strokeWidth="1.4" />
      <path d="M48 124L70 106M172 116L150 102" stroke="currentColor" strokeOpacity=".6" />
      <circle cx="70" cy="106" r="2.4" fill={accent} />
      <circle cx="150" cy="102" r="2.4" fill={accent} />
      <rect x="45" y="121" width="6" height="6" fill="var(--motif-screen, var(--paper-hi))" stroke="currentColor" />
      <rect x="169" y="113" width="6" height="6" fill="currentColor" />
      {/* swatches */}
      <rect x="198" y="22" width="26" height="20" fill="currentColor" />
      <rect x="198" y="46" width="26" height="20" fill="none" stroke="currentColor" />
      <rect x="198" y="70" width="26" height="20" fill={accent} />
      <g fontSize="5.5" fill="currentColor" fillOpacity=".7" style={mono}>
        <text x="198" y="99">COLOUR</text>
      </g>
      <g stroke="currentColor" strokeWidth="1">
        <circle cx="211" cy="124" r="6.5" fill="none" />
        <circle cx="211" cy="124" r="2.4" fill="currentColor" />
        <path d="M200 124h22M211 113v22" />
      </g>
    </>
  );
}

const MOTIFS: Record<CategorySlug, () => React.ReactElement> = {
  videography: Monitor,
  "video-editing": Timeline,
  "motion-graphics": Graph,
  "graphic-design": Artboard,
};

export function DisciplineMotif({ slug, className }: { slug: CategorySlug; className?: string }) {
  const Motif = MOTIFS[slug];
  return (
    <svg viewBox="0 0 240 150" className={className} aria-hidden="true" fill="none">
      <Motif />
    </svg>
  );
}

/* 20×20 glyphs for compact links (nav menus, discipline index). */
const GLYPHS: Record<CategorySlug, React.ReactNode> = {
  videography: (
    <>
      <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
      <circle cx="10" cy="10" r="2.4" />
    </>
  ),
  "video-editing": (
    <>
      <path d="M3 5.5h7M12.5 5.5H17M3 10h4M9.5 10H17M3 14.5h10" />
      <path d="M11.2 2.5v15" strokeWidth="1.6" />
    </>
  ),
  "motion-graphics": (
    <>
      <path d="M3 16C9 16 10 4 17 4" />
      <path d="M3 13.5l2.5 2.5L3 18.5.5 16zM17 1.5l2.5 2.5L17 6.5 14.5 4z" fill="currentColor" stroke="none" />
    </>
  ),
  "graphic-design": (
    <>
      <rect x="4" y="4" width="12" height="12" />
      <path d="M4 1v2M1 4h2M16 1v2M19 4h-2M4 19v-2M1 16h2M16 19v-2M19 16h-2M8 4v12M12 4v12" />
    </>
  ),
};

export function DisciplineGlyph({ slug, className }: { slug: CategorySlug; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {GLYPHS[slug]}
    </svg>
  );
}
