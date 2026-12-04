import { Timecode } from "@/components/site/Timecode";

/* Camera-monitor overlay for the hero portrait. Decorative only. */
export function CameraHud() {
  return (
    <div className="vf-hud" aria-hidden="true">
      <span className="vf-thirds" />
      <span className="vf-corner vf-tl" />
      <span className="vf-corner vf-tr" />
      <span className="vf-corner vf-bl" />
      <span className="vf-corner vf-br" />
      <span className="vf-af" />
      <div className="vf-row vf-row--top">
        <span className="vf-rec">
          <span className="rec-dot" /> REC
        </span>
        <Timecode className="vf-tc" />
        <span className="vf-batt">
          <i />
        </span>
      </div>
      <div className="vf-row vf-row--bottom">
        <span>ISO 800</span>
        <span>1/48</span>
        <span>F2.8</span>
        <ExposureMeter />
      </div>
    </div>
  );
}

function ExposureMeter() {
  return (
    <svg viewBox="0 0 74 14" className="vf-meter">
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${5 + i * 8} ${i === 4 ? 1 : 3}V8`} stroke="currentColor" strokeWidth={i === 4 ? 1.4 : 1} />
      ))}
      <path d="M40 9.5l3 4h-6z" fill="var(--champagne)" />
    </svg>
  );
}

/* Lens focus-distance scale, used as a quiet margin ornament. */
const MARKS: [string, number][] = [
  ["∞", 22],
  ["10", 70],
  ["5", 116],
  ["3", 162],
  ["2", 206],
  ["1.5", 246],
  ["1.2", 282],
  ["1", 314],
  ["0.8", 346],
];

export function FocusScale({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 52 380" className={className} aria-hidden="true" fill="none">
      <path d="M32 8V372" stroke="currentColor" strokeOpacity=".45" />
      {Array.from({ length: 37 }, (_, i) => (
        <path key={i} d={`M${i % 4 === 0 ? 24 : 28} ${10 + i * 10}H32`} stroke="currentColor" strokeOpacity=".45" />
      ))}
      <g fontSize="9" fill="currentColor" fillOpacity=".75" textAnchor="end" style={{ fontFamily: "var(--font-body)", fontWeight: 600 }}>
        {MARKS.map(([t, y]) => (
          <text key={t} x="20" y={y + 3}>
            {t}
          </text>
        ))}
        <text x="20" y="372" fillOpacity=".5">
          m
        </text>
      </g>
      <path d="M32 162H50" stroke="var(--brass)" strokeWidth="1.4" />
      <path d="M36 162l9-5.5v11z" fill="var(--brass)" />
    </svg>
  );
}
