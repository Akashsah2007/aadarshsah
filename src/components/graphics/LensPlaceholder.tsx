/*
 * Shown in the portrait frames until a photo is uploaded in the admin: a lens
 * seen head-on — knurled grip, engraved barrel, coated glass and nine
 * aperture blades — with the tagline engraved on the barrel.
 */

const C = { x: 200, y: 250 };

function polar(r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return [C.x + r * Math.cos(a), C.y + r * Math.sin(a)] as const;
}
const f = (n: number) => n.toFixed(1);

/* Knurled focus grip: 120 radial ridges. */
const KNURL = Array.from({ length: 120 }, (_, i) => {
  const [x1, y1] = polar(168, i * 3);
  const [x2, y2] = polar(184, i * 3);
  return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
}).join("");

/* Distance scale ticks on the inner ring. */
const SCALE = Array.from({ length: 72 }, (_, i) => {
  const deg = i * 5;
  const [x1, y1] = polar(i % 6 === 0 ? 131 : 134, deg);
  const [x2, y2] = polar(138, deg);
  return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
}).join("");

/* Nine blades: each runs from one edge of the opening out to the barrel, twisted. */
const BLADE_COUNT = 9;
const OPEN_R = 40;
const ROT = 12;
const BLADES = Array.from({ length: BLADE_COUNT }, (_, i) => {
  const a0 = ROT + (360 / BLADE_COUNT) * i;
  const a1 = a0 + 360 / BLADE_COUNT;
  const [x0, y0] = polar(OPEN_R, a0);
  const [x1, y1] = polar(OPEN_R, a1);
  const [x2, y2] = polar(118, a1 + 58);
  const [x3, y3] = polar(118, a0 + 58);
  return { d: `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A118 118 0 0 0 ${f(x3)} ${f(y3)}Z`, shade: i % 3 };
});
const OPENING = Array.from({ length: BLADE_COUNT }, (_, i) => polar(OPEN_R, ROT + (360 / BLADE_COUNT) * i))
  .map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`)
  .join("") + "Z";

export function LensPlaceholder({
  id = "lp",
  animated = false,
}: {
  /** Unique per instance so two lenses on one page don't share gradient ids. */
  id?: string;
  /** The hero's lens: the iris breathes (CSS, paused off-screen and under reduced motion). */
  animated?: boolean;
}) {
  const u = (name: string) => `${id}-${name}`;
  const ref = (name: string) => `url(#${u(name)})`;
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMid slice"
      className={`lens-placeholder${animated ? " lens-live" : ""}`}
      role="img"
      aria-label="Lens illustration"
    >
      <defs>
        <radialGradient id={u("bg")} cx="60%" cy="30%" r="90%">
          <stop offset="0" stopColor="#0c5e57" />
          <stop offset=".55" stopColor="#023532" />
          <stop offset="1" stopColor="#011513" />
        </radialGradient>
        <radialGradient id={u("barrel")} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#0e3a36" />
          <stop offset="1" stopColor="#020f0e" />
        </radialGradient>
        <radialGradient id={u("glass")} cx="38%" cy="34%" r="72%">
          <stop offset="0" stopColor="#138377" />
          <stop offset=".45" stopColor="#04403b" />
          <stop offset="1" stopColor="#000a09" />
        </radialGradient>
        <radialGradient id={u("hole")} cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#11504a" />
          <stop offset="1" stopColor="#000605" />
        </radialGradient>
        <linearGradient id={u("coat-a")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe0a8" stopOpacity=".85" />
          <stop offset="1" stopColor="#f08a3c" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={u("coat-b")} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3fb8aa" stopOpacity=".7" />
          <stop offset="1" stopColor="#1e8a80" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="400" height="500" fill={ref("bg")} />
      <circle cx="200" cy="268" r="196" fill="#000" opacity=".28" />

      {/* barrel + knurled grip */}
      <circle cx="200" cy="250" r="190" fill={ref("barrel")} />
      <path d={KNURL} stroke="#f6f1e7" strokeOpacity=".13" strokeWidth="1.6" />
      <circle cx="200" cy="250" r="190" fill="none" stroke="#f7c873" strokeOpacity=".35" strokeWidth="1.2" />
      <circle cx="200" cy="250" r="166" fill="#031a18" stroke="#f7c873" strokeOpacity=".25" />

      <path className="lp-focus" d={SCALE} stroke="#f6f1e7" strokeOpacity=".35" />
      <circle cx="200" cy="250" r="140" fill="none" stroke="#f7c873" strokeOpacity=".45" strokeWidth="1.4" />

      {/* glass, blades, opening */}
      <circle cx="200" cy="250" r="126" fill={ref("glass")} />
      <g className="lp-iris">
        <g className="lp-blades">
          {BLADES.map((b, i) => (
            <path key={i} d={b.d} fill={["#07302d", "#093a36", "#0b4540"][b.shade]} stroke="#f7c873" strokeOpacity=".16" strokeWidth=".8" />
          ))}
        </g>
        <path className="lp-opening" d={OPENING} fill={ref("hole")} stroke="#f7c873" strokeOpacity=".3" />
      </g>
      <circle cx="200" cy="250" r="118" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="6" />

      {/* coating reflections + speculars */}
      <g className="lp-glint">
        <path d="M112 196A100 100 0 0 1 176 152" stroke={ref("coat-a")} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M100 232A100 100 0 0 1 104 214" stroke="#fbe0a8" strokeOpacity=".45" strokeWidth="6" strokeLinecap="round" fill="none" />
      </g>
      <path className="lp-glint lp-glint--b" d="M296 296A100 100 0 0 1 248 342" stroke={ref("coat-b")} strokeWidth="7" strokeLinecap="round" fill="none" />
      <ellipse className="lp-spec" cx="166" cy="208" rx="7" ry="4" transform="rotate(-35 166 208)" fill="#fff" fillOpacity=".55" />
      <circle cx="232" cy="284" r="3" fill="#fff" fillOpacity=".25" />
      <circle cx="200" cy="250" r="126" fill="none" stroke="#fff" strokeOpacity=".06" strokeWidth="2" />
    </svg>
  );
}
