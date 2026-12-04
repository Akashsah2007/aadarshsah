/*
 * The four disciplines. Each one has its own project-detail fields, matching
 * how that kind of work is actually described.
 */

export type CategorySlug = "videography" | "video-editing" | "motion-graphics" | "graphic-design";

export interface DetailField {
  key: string;
  label: string;
  /** Prompt shown in the admin editor. */
  hint: string;
}

export interface CategoryDef {
  slug: CategorySlug;
  index: string;
  label: string;
  /** Label for the project's `type` column on this category. */
  typeLabel: string;
  typeHint: string;
  /** Heading above the main media on a project page. */
  finalLabel: string;
  softwareLabel: string;
  /** Panel colour for this discipline's motif: teal (dark) or paper (light). */
  tone: "dark" | "light";
  /** The first field reads as the brief; the rest are the story sections. */
  fields: DetailField[];
}

export const CATEGORIES: CategoryDef[] = [
  {
    slug: "videography", tone: "dark",
    index: "01",
    label: "Videography",
    typeLabel: "Shoot type",
    typeHint: "e.g. Event coverage, Brand shoot, Short film",
    finalLabel: "Final footage",
    softwareLabel: "Gear & software",
    fields: [
      { key: "objective", label: "Project objective", hint: "What did this shoot need to achieve?" },
      { key: "visualConcept", label: "Visual concept", hint: "The look and feeling you were going for." },
      { key: "cameraApproach", label: "Camera & shooting approach", hint: "Movement, lenses, frame rates, handheld vs. stabilised…" },
      { key: "compositionLighting", label: "Composition & lighting", hint: "How you framed shots and worked with light." },
    ],
  },
  {
    slug: "video-editing", tone: "light",
    index: "02",
    label: "Video Editing",
    typeLabel: "Video type",
    typeHint: "e.g. Reel, Promo, YouTube video, Music video",
    finalLabel: "Final video",
    softwareLabel: "Software used",
    fields: [
      { key: "purpose", label: "Purpose", hint: "Why this video exists and who it was for." },
      { key: "storytelling", label: "Storytelling concept", hint: "The story or idea the edit is built around." },
      { key: "editingApproach", label: "Editing approach", hint: "How you structured the cut." },
      { key: "pacing", label: "Pacing & transitions", hint: "Rhythm, cut points, transitions." },
      { key: "colorGrading", label: "Color grading", hint: "The grade and why it suits the story." },
      { key: "soundDesign", label: "Sound design", hint: "Music, effects, mix." },
    ],
  },
  {
    slug: "motion-graphics", tone: "light",
    index: "03",
    label: "Motion Graphics",
    typeLabel: "Animation type",
    typeHint: "e.g. Logo animation, Kinetic typography, Explainer",
    finalLabel: "Final animation",
    softwareLabel: "Software used",
    fields: [
      { key: "purpose", label: "Purpose", hint: "What the animation needed to do." },
      { key: "creativeConcept", label: "Creative concept", hint: "The core idea." },
      { key: "motionStyle", label: "Motion style", hint: "Easing, timing, energy." },
      { key: "typography", label: "Typography & visual direction", hint: "Type choices, colour, visual language." },
      { key: "process", label: "Animation process", hint: "From storyboard to render." },
    ],
  },
  {
    slug: "graphic-design", tone: "dark",
    index: "04",
    label: "Graphic Design",
    typeLabel: "Design type",
    typeHint: "e.g. Poster, Social campaign, Thumbnail, Brand identity",
    finalLabel: "Final design",
    softwareLabel: "Software used",
    fields: [
      { key: "purpose", label: "Project purpose", hint: "What the design needed to communicate." },
      { key: "audience", label: "Target audience", hint: "Who it was designed for." },
      { key: "concept", label: "Design concept", hint: "The central idea." },
      { key: "inspiration", label: "Visual inspiration", hint: "References and influences." },
      { key: "colorType", label: "Color & typography choices", hint: "Palette and type, and why." },
      { key: "layout", label: "Layout & composition", hint: "Grid, hierarchy, balance." },
    ],
  },
];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);

export function getCategory(slug: string): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function isCategory(slug: string): slug is CategorySlug {
  return CATEGORY_SLUGS.includes(slug as CategorySlug);
}

/** Short names for tabs and chips. */
export const SHORT_LABELS: Record<CategorySlug, string> = {
  videography: "Videography",
  "video-editing": "Editing",
  "motion-graphics": "Motion",
  "graphic-design": "Design",
};
