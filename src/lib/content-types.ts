import type { CategorySlug } from "./categories";

/* Editable site content. Stored as JSON in the `settings` table, one key per section. */

export const SOCIAL_PLATFORMS = [
  "instagram",
  "youtube",
  "behance",
  "tiktok",
  "linkedin",
  "facebook",
  "vimeo",
  "x",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  behance: "Behance",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  vimeo: "Vimeo",
  x: "X",
};

export interface Profile {
  name: string;
  tagline: string;
  greeting: string;
  intro: string;
  description: string;
  location: string;
  /** The owner's photo at the top of the home page. */
  portraitId: number | null;
}

export interface About {
  title: string;
  body: string;
  portraitId: number | null;
}

export interface Responsibility {
  title: string;
  text: string;
}

/** The gym collaboration: a short section on the home page, and a page of its own at /gym. */
export interface Experience {
  title: string;
  description: string;
  months: number;
  organisation: string;
  period: string;
  responsibilities: Responsibility[];
  /** Optional highlight image / video / link for the collaboration. */
  mediaId: number | null;
  /** The collaborator's own social accounts (where the work was published). */
  socials: Social[];
  /** Proof of work: a scan or photo of the experience / recommendation letter. */
  letterId: number | null;
  /** One line under the letter, e.g. who wrote it. */
  letterCaption: string;
  /** A certificate from the collaboration, shown beside the letter. */
  certificateId: number | null;
  certificateCaption: string;
  /** What the menu calls the gym page. */
  navLabel: string;
  /** Heading above the gym projects on the gym page. */
  workTitle: string;
  /** Longer text that appears only on the gym page. */
  story: string;
  /** Results or moments worth pointing out, only on the gym page. Hidden while empty. */
  highlights: Responsibility[];
}

export interface FaqItem {
  q: string;
  a: string;
}

/** Questions and answers, on the home and contact pages. Hidden while there are no questions. */
export interface Faq {
  label: string;
  title: string;
  lede: string;
  items: FaqItem[];
}

export interface Social {
  platform: SocialPlatform;
  url: string;
}

export interface Contact {
  email: string;
  phone: string;
  whatsapp: string;
  socials: Social[];
  /** Optional image / video beside the enquiry form. */
  mediaId: number | null;
}

export interface Discipline {
  slug: CategorySlug;
  title: string;
  tagline: string;
  description: string;
  deliverables: string[];
  /** Replaces the drawn motif on the tile and category page when set. */
  mediaId?: number | null;
}

export interface Practice {
  title: string;
  text: string;
}

export interface Services {
  intro: string;
  disciplines: Discipline[];
  practices: Practice[];
}

export interface Tool {
  name: string;
  use: string;
}

export interface Showreel {
  label: string;
  title: string;
  caption: string;
  /** The section only appears once a video (upload or YouTube/Vimeo link) is set. */
  mediaId: number | null;
}

/*
 * Every heading, label and line of interface copy on the public site.
 * In titles, wrap words in *asterisks* to set them in the accent colour.
 */
export interface SiteCopy {
  seoTitle: string;
  seoDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  expertiseLabel: string;
  expertiseTitle: string;
  expertiseCta: string;
  workLabel: string;
  workTitle: string;
  workCta: string;
  workEmpty: string;
  experienceLabel: string;
  aboutLabel: string;
  aboutFollow: string;
  toolsLabel: string;
  toolsTitle: string;
  toolsLede: string;
  contactLabel: string;
  contactTitle: string;
  contactLede: string;
  contactSuccess: string;
  /** How quickly enquiries are answered, e.g. "within 24 hours". */
  contactReply: string;
  workPageTitle: string;
  workPageLede: string;
  categoryCta: string;
  projectCta: string;
  footerNote: string;
}

/** The site's two colour families — everything else (teal shades, amber/gold) is mixed from these. */
export interface Theme {
  /** Brand colour — headers, dark chapters, most backgrounds. */
  teal: string;
  /** Accent colour — buttons, highlights, the REC dot. */
  accent: string;
}

export interface SiteContent {
  profile: Profile;
  about: About;
  experience: Experience;
  contact: Contact;
  services: Services;
  tools: Tool[];
  showreel: Showreel;
  faq: Faq;
  copy: SiteCopy;
  theme: Theme;
}

export type ContentKey = keyof SiteContent;

/* Places on the site that can hold an uploaded image / video or a video link. */
export const SECTION_MEDIA_TARGETS = ["profile", "about", "experience", "letter", "certificate", "contact", "showreel"] as const;
export type SectionMediaTarget = (typeof SECTION_MEDIA_TARGETS)[number] | `discipline:${CategorySlug}`;
