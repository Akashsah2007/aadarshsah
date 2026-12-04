import { BRAND_ICONS, type BrandKey } from "@/lib/brand-icons";

/*
 * The real logo of each piece of software, in the app's own colour (paths in
 * src/lib/brand-icons.ts, fetched by scripts/fetch-brand-icons.mjs). A tool with
 * no logo on file gets its initials on a teal tile instead.
 */

const LOGOS: [RegExp, BrandKey][] = [
  [/premiere/i, "premiere"],
  [/after\s*effects/i, "aftereffects"],
  [/photoshop/i, "photoshop"],
  [/illustrator/i, "illustrator"],
  [/lightroom/i, "lightroom"],
  [/indesign/i, "indesign"],
  [/audition/i, "audition"],
  [/davinci|resolve/i, "davinci"],
  [/canva/i, "canva"],
  [/capcut|cap\s*cut/i, "capcut"],
  [/figma/i, "figma"],
  [/blender/i, "blender"],
];

const initials = (name: string) =>
  name
    .replace(/^adobe\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w, i) => (i === 0 ? w[0].toUpperCase() : w[0].toLowerCase()))
    .join("") || "•";

export function ToolIcon({ name, className }: { name: string; className?: string }) {
  const key = LOGOS.find(([re]) => re.test(name))?.[1];
  if (key) {
    const logo = BRAND_ICONS[key];
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
        <path d={logo.d} fill={`#${logo.hex}`} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="46" height="46" rx="11" fill="#013f3c" />
      <text x="24" y="31" textAnchor="middle" fontSize="21" fontWeight="800" fill="#f7c873" style={{ fontFamily: "var(--font-body)", letterSpacing: "-0.02em" }}>
        {initials(name)}
      </text>
    </svg>
  );
}
