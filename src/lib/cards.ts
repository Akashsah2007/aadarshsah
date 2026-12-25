import type { Media, MediaLite, Project } from "./types";
import { getCategory, type CategorySlug } from "./categories";

/* The slice of a project that list views send to the browser. */
export interface ProjectCardData {
  id: number;
  href: string;
  slug: string;
  category: CategorySlug;
  categoryLabel: string;
  title: string;
  type: string;
  year: string;
  summary: string;
  role: string;
  software: string[];
  featured: boolean;
  collab: boolean;
  cover: MediaLite | null;
}

export function liteOf(m: Media | null, fallbackAlt = ""): MediaLite | null {
  if (!m) return null;
  return {
    kind: m.kind,
    src: m.src,
    poster: m.poster,
    thumb: m.thumb,
    width: m.width,
    height: m.height,
    duration: m.duration,
    alt: m.alt || fallbackAlt,
    caption: m.caption,
  };
}

export function projectHref(p: Pick<Project, "category" | "slug">): string {
  return `/work/${p.category}/${p.slug}`;
}

export function toCard(p: Project): ProjectCardData {
  return {
    id: p.id,
    href: projectHref(p),
    slug: p.slug,
    category: p.category,
    categoryLabel: getCategory(p.category)?.label ?? p.category,
    title: p.title,
    type: p.type,
    year: p.year,
    summary: p.summary,
    role: p.role,
    software: p.software,
    featured: p.featured,
    collab: p.collab,
    cover: liteOf(p.cover, p.title),
  };
}

/** Work shown around the site. Collaboration pieces (the gym) appear only in the Experience section and on their own pages. */
export function portfolioOnly<T extends { collab: boolean }>(projects: T[]): T[] {
  return projects.filter((p) => !p.collab);
}

/** Vertical videos only, from the portfolio and the gym: the strip under the showreel. Wide videos and pictures never qualify. */
export function reelsOf(projects: ProjectCardData[]): ProjectCardData[] {
  return projects.filter((p) => p.cover && p.cover.kind !== "image" && p.cover.height > p.cover.width);
}

/** The projects the home page's "All" view shows: the lead piece plus up to seven more. */
export function homeSelection(projects: ProjectCardData[]): ProjectCardData[] {
  const feature = projects.find((p) => p.featured) ?? projects[0];
  return feature ? [feature, ...projects.filter((p) => p !== feature).slice(0, 7)] : [];
}
