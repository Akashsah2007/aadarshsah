/* Pure helpers, safe on client and server. */

const COMMON_RATIOS: [number, string][] = [
  [16 / 9, "16:9"],
  [9 / 16, "9:16"],
  [1, "1:1"],
  [4 / 5, "4:5"],
  [5 / 4, "5:4"],
  [3 / 2, "3:2"],
  [2 / 3, "2:3"],
  [4 / 3, "4:3"],
  [3 / 4, "3:4"],
  [21 / 9, "21:9"],
  [2.39, "2.39:1"],
  [1.85, "1.85:1"],
  [1 / 1.414, "A-size"],
];

export function ratioOf(w: number, h: number): number | null {
  return w > 0 && h > 0 ? w / h : null;
}

/**
 * srcset for a still that has a small version. The versions are limited on their longer side (640 and
 * 1600 px), so a vertical picture's are narrower than that; browsers need the real widths to choose well.
 */
export function stillSrcSet(m: { kind: string; src: string; poster: string; thumb: string; width: number; height: number }): string | undefined {
  const still = m.poster || (m.kind === "image" ? m.src : "");
  if (!m.thumb || !still) return undefined;
  const long = Math.max(m.width, m.height);
  const widthAt = (max: number) => (long ? Math.round(m.width * Math.min(1, max / long)) : max);
  return `${m.thumb} ${widthAt(640)}w, ${still} ${widthAt(m.poster ? 1600 : long || 1600)}w`;
}

export function ratioLabel(w: number, h: number): string {
  const r = ratioOf(w, h);
  if (!r) return "";
  for (const [value, label] of COMMON_RATIOS) {
    // Tight match, so a 2.40:1 frame isn't labelled 2.39:1.
    if (Math.abs(r - value) / value < 0.003) return label;
  }
  return r >= 1 ? `${r.toFixed(2)}:1` : `1:${(1 / r).toFixed(2)}`;
}

export function orientation(w: number, h: number): "portrait" | "landscape" | "square" {
  const r = ratioOf(w, h) ?? 16 / 9;
  if (r < 0.95) return "portrait";
  if (r > 1.05) return "landscape";
  return "square";
}

export function formatDuration(seconds: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "";
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m % 60).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export function formatBytes(n: number): string {
  if (!n) return "";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 && i ? 1 : 0)} ${units[i]}`;
}

export function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function handleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    // Skip path prefixes like linkedin.com/in/… or youtube.com/c/…
    const parts = u.pathname.split("/").filter(Boolean);
    const part = (["in", "company", "c", "user", "channel"].includes(parts[0] ?? "") ? parts[1] : parts[0]) ?? "";
    return part ? (part.startsWith("@") ? part : `@${part}`) : u.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const SOCIAL_BASES: Record<string, string> = {
  instagram: "https://www.instagram.com/",
  youtube: "https://www.youtube.com/@",
  behance: "https://www.behance.net/",
  tiktok: "https://www.tiktok.com/@",
  linkedin: "https://www.linkedin.com/in/",
  facebook: "https://www.facebook.com/",
  vimeo: "https://vimeo.com/",
  x: "https://x.com/",
};

/** "@addy.visuals" or "addy.visuals" → the profile's full address; full links pass through unchanged. */
export function socialUrlFrom(platform: string, raw: string): string {
  const v = raw.trim();
  if (!v) return "";
  if (/^@?[\w.-]+$/.test(v) && !/\.(com|net|org|in|np|me|tv)$/i.test(v) && SOCIAL_BASES[platform]) {
    return SOCIAL_BASES[platform] + v.replace(/^@/, "");
  }
  return v;
}

/** wa.me link from a phone number in any format. */
export function whatsappLink(number: string): string {
  const digits = number.replace(/[^\d]/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

export function telLink(number: string): string {
  const clean = number.replace(/[^\d+]/g, "");
  return clean ? `tel:${clean}` : "";
}

export function formatDate(iso: string): string {
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Fills the {words} in a piece of site wording. */
export const fill = (text: string, values: Record<string, string>): string => text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
