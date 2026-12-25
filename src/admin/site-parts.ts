import { CATEGORIES } from "@/lib/categories";
import { ALL_TEXT } from "@/lib/ui-text";

/* The parts of the site as the editor shows them, shared by the forms (Edit site) and the visual editor. "live" is where each shows on the site. */
export const SECTIONS = [
  { id: "profile", label: "Top of the page", about: "Your photo, name and introduction", live: "/" },
  { id: "showreel", label: "Showreel", about: "The big video after the opening", live: "/#showreel" },
  { id: "services", label: "What I do", about: "Your four services and their pictures", live: "/#expertise" },
  { id: "work", label: "My work", about: "Headings and buttons around your projects", live: "/#work" },
  { id: "experience", label: "Gym", about: "Certificate, proof of work, dates and services", live: "/gym" },
  { id: "about", label: "About me", about: "Your story and a second photo", live: "/#about" },
  { id: "tools", label: "Tools", about: "The software you use", live: "/#tools" },
  { id: "faq", label: "Questions", about: "Questions and their answers", live: "/#faq" },
  { id: "contact", label: "Contact", about: "Email, phone, social links and the form", live: "/#contact" },
  { id: "menu", label: "Menu and footer", about: "Words at the very top and bottom", live: "/" },
  { id: "projects", label: "Work and project pages", about: "Headings and labels on those pages", live: "/work" },
  { id: "seo", label: "Google and sharing", about: "How the site appears in search", live: "/" },
  { id: "theme", label: "Colours", about: "The two colours everything uses", live: "/" },
] as const;
/** The first nine follow the home page from top to bottom; the rest are used everywhere. */
export const ON_HOME = 9;

export type SectionId = (typeof SECTIONS)[number]["id"];
export const isSection = (s: string): s is SectionId => SECTIONS.some((x) => x.id === s);
export const sectionLabel = (id: string) => SECTIONS.find((s) => s.id === id)?.label ?? id;

/* A few ready-made pairs, so picking a theme doesn't mean hunting for hex codes. */
export const THEME_PRESETS: { name: string; teal: string; accent: string }[] = [
  { name: "Teal & amber (default)", teal: "#00655f", accent: "#f08a3c" },
  { name: "Midnight & gold", teal: "#0b2a4a", accent: "#f7c873" },
  { name: "Forest & copper", teal: "#1e4d2b", accent: "#c97a4a" },
  { name: "Plum & rose", teal: "#3b1f3d", accent: "#e8738a" },
  { name: "Charcoal & electric blue", teal: "#222427", accent: "#3fa3ff" },
];

/* ---------- What the visual editor can change, part by part ---------- */

export interface FieldDef {
  /** Where it's stored, e.g. "about.title" (see lib/edit.ts). */
  path: string;
  label: string;
  max: number;
  /** Rows of the text box, for longer text. */
  rows?: number;
  type?: "email" | "tel" | "number" | "url";
  placeholder?: string;
}

export interface ListDef {
  path: string;
  label: string;
  add: string;
  max: number;
  /** Empty for a list of plain texts (what a service includes). */
  item: { key: string; label: string; max: number; rows?: number }[];
  /** What a new row says until it's typed over, so it can be seen on the page at once. */
  blank: Record<string, string> | string;
}

export interface SlotDef {
  target: string;
  label: string;
  hint: string;
  imagesOnly?: boolean;
  /** Accepts YouTube / Vimeo links. */
  links?: boolean;
}

export interface PartDef {
  slots?: SlotDef[];
  fields?: FieldDef[];
  lists?: ListDef[];
  /** Path of the social links edited here. */
  socials?: string;
}

const titled = (label: string, max: number) => [
  { key: "title", label, max: 80 },
  { key: "text", label: "Text (optional)", max, rows: 2 },
];

export const PARTS: Partial<Record<SectionId, PartDef>> = {
  profile: {
    slots: [{ target: "profile", label: "Your photo", hint: "Shown whole. A vertical photo (4:5) works best.", imagesOnly: true }],
    fields: [
      { path: "profile.greeting", label: "Greeting", max: 40 },
      { path: "profile.name", label: "Your name", max: 80 },
      { path: "profile.intro", label: "Introduction", max: 300, rows: 3 },
      { path: "profile.tagline", label: "Tagline", max: 160 },
    ],
  },
  showreel: {
    slots: [{ target: "showreel", label: "Showreel video", hint: "Leave it empty to hide this part of the page.", links: true }],
    fields: [
      { path: "showreel.title", label: "Heading", max: 140 },
      { path: "showreel.caption", label: "Text under it (optional)", max: 400, rows: 2 },
    ],
  },
  services: {
    slots: CATEGORIES.map((c) => ({ target: `discipline:${c.slug}`, label: c.label, hint: "Leave it empty to show the drawing." })),
    fields: [
      { path: "services.intro", label: "Introduction", max: 800, rows: 3 },
      ...CATEGORIES.flatMap((c) => [
        { path: `services.disciplines.${c.slug}.title`, label: `${c.label}: name`, max: 60 },
        { path: `services.disciplines.${c.slug}.tagline`, label: `${c.label}: tagline`, max: 120 },
        { path: `services.disciplines.${c.slug}.description`, label: `${c.label}: description`, max: 600, rows: 3 },
      ]),
    ],
    lists: [
      ...CATEGORIES.map((c) => ({ path: `services.disciplines.${c.slug}.deliverables`, label: `${c.label}: what you offer`, add: "Add a line", max: 8, item: [], blank: "New line" })),
      { path: "services.practices", label: "Also part of the practice", add: "Add a practice", max: 6, item: titled("Title", 300), blank: { title: "New practice", text: "" } },
    ],
  },
  experience: {
    slots: [
      { target: "experience", label: "Logo", hint: "A square picture fits best.", links: true },
      { target: "certificate", label: "Certificate", hint: "A photo or scan. Visitors can open it full size." },
      { target: "letter", label: "Proof of work", hint: "Your letter from the gym, as a photo or scan." },
    ],
    fields: [
      { path: "experience.organisation", label: "Gym name", max: 120 },
      { path: "experience.title", label: "Tagline", max: 160 },
      { path: "experience.description", label: "Short description", max: 1200, rows: 4 },
      { path: "experience.period", label: "Joined – ended", max: 80, placeholder: "Jan 2024 – Jan 2025" },
      { path: "experience.months", label: "Months", max: 3, type: "number" },
      { path: "experience.certificateCaption", label: "Line under the certificate (optional)", max: 160 },
      { path: "experience.letterCaption", label: "Line under the letter (optional)", max: 160 },
      { path: "experience.workTitle", label: "Heading above the projects", max: 140 },
      { path: "experience.navLabel", label: "Name in the menu", max: 24 },
      { path: "experience.story", label: "The full story, on the gym page (optional)", max: 5000, rows: 6 },
    ],
    lists: [
      { path: "experience.responsibilities", label: "Services", add: "Add a service", max: 8, item: titled("Service", 400), blank: { title: "New service", text: "" } },
      { path: "experience.highlights", label: "Highlights, on the gym page (optional)", add: "Add a highlight", max: 8, item: titled("Title", 400), blank: { title: "New highlight", text: "" } },
    ],
    socials: "experience.socials",
  },
  about: {
    slots: [{ target: "about", label: "About photo or video", hint: "Your main photo shows here until you add one." }],
    fields: [
      { path: "about.title", label: "Heading", max: 120 },
      { path: "about.body", label: "Your story (blank line between paragraphs)", max: 5000, rows: 9 },
    ],
  },
  tools: {
    lists: [
      {
        path: "tools",
        label: "Your tools",
        add: "Add a tool",
        max: 16,
        item: [
          { key: "name", label: "Software", max: 60 },
          { key: "use", label: "Used for", max: 80 },
        ],
        blank: { name: "New tool", use: "What it's for" },
      },
    ],
  },
  faq: {
    fields: [{ path: "faq.title", label: "Heading", max: 140 }],
    lists: [
      {
        path: "faq.items",
        label: "Questions",
        add: "Add a question",
        max: 30,
        item: [
          { key: "q", label: "Question", max: 200 },
          { key: "a", label: "Answer (blank line between paragraphs)", max: 2000, rows: 4 },
        ],
        blank: { q: "New question", a: "Its answer" },
      },
    ],
  },
  contact: {
    slots: [{ target: "contact", label: "Picture or video beside the form", hint: "Optional.", links: true }],
    fields: [
      { path: "contact.email", label: "Email address", max: 200, type: "email" },
      { path: "contact.phone", label: "Phone number", max: 40, type: "tel" },
      { path: "contact.whatsapp", label: "WhatsApp number, if different", max: 40, type: "tel" },
    ],
    socials: "contact.socials",
  },
};

/** The wording kept with each part (headings, buttons, labels), as fields. */
const wording = (page: string, main: boolean): FieldDef[] =>
  ALL_TEXT.filter(([, def]) => def.page === page && !!def.main === main).map(([key, def]) => ({
    path: `copy.${key}`,
    label: def.label,
    max: def.long ? 400 : 200,
    rows: def.long ? 3 : undefined,
    // What the site shows when it's left empty.
    placeholder: def.text,
  }));
export const mainWording = (id: SectionId) => wording(id, true);
export const smallWording = (id: SectionId) => wording(id, false);

/** A project's own texts, as fields. */
export function projectFields(id: number, category: string): FieldDef[] {
  const c = CATEGORIES.find((x) => x.slug === category) ?? CATEGORIES[0];
  const at = `project.${id}`;
  return [
    { path: `${at}.title`, label: "Title", max: 140 },
    { path: `${at}.summary`, label: "Short description", max: 400, rows: 3 },
    { path: `${at}.type`, label: c.typeLabel, max: 120, placeholder: c.typeHint },
    { path: `${at}.year`, label: "Year", max: 20, placeholder: "2025" },
    { path: `${at}.client`, label: "Client", max: 120 },
    { path: `${at}.role`, label: "Your role", max: 200 },
    { path: `${at}.software`, label: `${c.softwareLabel}, separated by commas`, max: 400 },
    { path: `${at}.link`, label: "Link to it elsewhere", max: 300, type: "url", placeholder: "https://" },
    ...c.fields.map((f) => ({ path: `${at}.details.${f.key}`, label: f.label, max: 4000, rows: 3, placeholder: f.hint })),
  ];
}

/** The list a path belongs to ("faq.items.2.q" → faq.items). */
export const listAt = (path: string): ListDef | undefined =>
  Object.values(PARTS)
    .flatMap((p) => p.lists ?? [])
    .find((l) => path === l.path || path.startsWith(`${l.path}.`));

/** The part of the editor a path is changed in. */
export function sectionOf(path: string): SectionId | null {
  if (path.startsWith("copy.")) return (ALL_TEXT.find(([key]) => `copy.${key}` === path)?.[1].page as SectionId | undefined) ?? null;
  const key = path.split(".")[0];
  return isSection(key) ? key : null;
}
export const sectionOfSlot = (target: string): SectionId =>
  (Object.entries(PARTS).find(([, p]) => p.slots?.some((s) => s.target === target))?.[0] as SectionId | undefined) ?? "profile";

const KNOWN = new Map<string, FieldDef>(
  [...Object.values(PARTS).flatMap((p) => p.fields ?? []), ...SECTIONS.flatMap((s) => [...mainWording(s.id), ...smallWording(s.id)])].map((f) => [f.path, f])
);

/** What a text is called and how long it may be. */
export function describe(path: string): { label: string; max: number } {
  const known = KNOWN.get(path);
  if (known) return known;
  const list = listAt(path);
  if (list) {
    const field = list.item.find((f) => path.endsWith(`.${f.key}`));
    return field ? { label: field.label.replace(/ \(.*/, ""), max: field.max } : { label: list.label, max: 120 };
  }
  if (path.startsWith("project.")) {
    const [, id, ...rest] = path.split(".");
    const name = rest.join(".");
    const field = CATEGORIES.flatMap((c) => projectFields(Number(id), c.slug)).find((f) => f.path === `project.${id}.${name}`);
    if (field) return field;
  }
  return { label: "Text", max: 400 };
}
