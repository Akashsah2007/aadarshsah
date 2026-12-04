import { BRAND_ICONS } from "@/lib/brand-icons";
import type { SocialPlatform } from "@/lib/content-types";

/*
 * The real platform logos (src/lib/brand-icons.ts), 24×24. By default they take
 * the surrounding text colour; with `colored` they use the platform's own colour
 * (Instagram its gradient, defined once in <ShapeDefs />).
 */

type Icon = SocialPlatform | "whatsapp" | "mail" | "phone";

const BRAND_FILL: Partial<Record<Icon, string>> = {
  instagram: "url(#brand-instagram)",
};

const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 1.8 } as const;

export function SocialIcon({ platform, className, colored = false }: { platform: Icon; className?: string; colored?: boolean }) {
  if (platform === "mail") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
        <rect x="3" y="5.5" width="18" height="13" rx="2" {...LINE} />
        <path d="M3.8 7l8.2 6 8.2-6" {...LINE} />
      </svg>
    );
  }
  if (platform === "phone") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
        <path d="M6.6 3.5h2.6l1.4 4.2-2 1.4a12 12 0 0 0 6.3 6.3l1.4-2 4.2 1.4v2.6c0 1-.8 1.8-1.8 1.8C10.6 19.2 4.8 13.4 4.8 5.3c0-1 .8-1.8 1.8-1.8z" {...LINE} strokeLinejoin="round" />
      </svg>
    );
  }
  const logo = BRAND_ICONS[platform];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d={logo.d} fill={colored ? (BRAND_FILL[platform] ?? `#${logo.hex}`) : "currentColor"} />
    </svg>
  );
}
