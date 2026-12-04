import type { CategorySlug } from "./categories";

/* Data shapes shared by the Express API (server/) and the React app (src/). */

export type MediaKind = "image" | "video" | "embed";
export type MediaSlot = "primary" | "gallery" | "site";

export interface Media {
  id: number;
  projectId: number | null;
  slot: MediaSlot;
  kind: MediaKind;
  /** URL path (/media/…, /samples/…) or, for embeds, the player URL. */
  src: string;
  /** Still used for previews: a video frame, a downscaled image or an embed thumbnail. */
  poster: string;
  /** ~640px still for grids and lists (empty for older uploads). */
  thumb: string;
  width: number;
  height: number;
  duration: number;
  mime: string;
  size: number;
  alt: string;
  caption: string;
  sortOrder: number;
}

/** The part of a media row the public site needs. */
export type MediaLite = Pick<Media, "kind" | "src" | "poster" | "thumb" | "width" | "height" | "duration" | "alt" | "caption">;

export interface Project {
  id: number;
  slug: string;
  category: CategorySlug;
  title: string;
  type: string;
  summary: string;
  client: string;
  year: string;
  role: string;
  software: string[];
  details: Record<string, string>;
  /** Where this project lives outside the site — the client's site, YouTube, Behance… Shown as a button. */
  link: string;
  featured: boolean;
  published: boolean;
  collab: boolean;
  isSample: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  cover: Media | null;
}

export interface ProjectWithMedia extends Project {
  media: Media[];
}

export const ENQUIRY_STATUSES = ["new", "read", "replied", "archived"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export interface Enquiry {
  id: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  service: string;
  budget: string;
  deadline: string;
  description: string;
  reference: string;
  status: EnquiryStatus;
  notes: string;
  emailStatus: string;
  createdAt: string;
}

/** Media uploaded by the browser, before it's recorded in the database. */
export interface UploadedMedia {
  kind: "image" | "video";
  src: string;
  poster: string;
  /** ~640px still for grids and lists (empty for older uploads). */
  thumb: string;
  width: number;
  height: number;
  duration: number;
  mime: string;
  size: number;
  alt: string;
}

/**
 * Reference shown to clients and in the inbox. The id is scrambled (a reversible
 * multiplicative hash) so references don't reveal how many enquiries came before.
 */
export function enquiryRef(id: number): string {
  const scrambled = Number((BigInt(id) * 2654435761n) % 4294967296n);
  return `ENQ-${scrambled.toString(36).toUpperCase().padStart(6, "0").slice(-6)}`;
}
