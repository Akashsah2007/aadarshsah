import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES } from "@/lib/categories";
import type { SiteContent } from "@/lib/content-types";
import { ALL_TEXT } from "@/lib/ui-text";

interface Hit {
  section: string;
  /** Name of the form field to open; empty for rows, which open their page. */
  field: string;
  label: string;
  text: string;
}

const OWN_FIELDS: Partial<Record<keyof SiteContent, Record<string, string>>> = {
  profile: {
    name: "Your name",
    greeting: "Greeting",
    tagline: "Tagline",
    intro: "Introduction",
    location: "Location",
  },
  showreel: { title: "Heading", caption: "Caption" },
  services: { intro: "Introduction" },
  experience: {
    organisation: "Gym name",
    title: "Tagline",
    description: "Short description",
    period: "Joined – ended",
    workTitle: "Heading above the projects",
    navLabel: "Name in the menu",
    story: "The full story",
    letterCaption: "Line under the letter",
    certificateCaption: "Line under the certificate",
  },
  about: { title: "Title", body: "Your story" },
  faq: { title: "Heading" },
  contact: { email: "Email address", phone: "Phone number", whatsapp: "WhatsApp" },
};

/** Every text on the site with the place it's edited. */
function listTexts(c: SiteContent): Hit[] {
  const own = Object.entries(OWN_FIELDS).flatMap(([section, fields]) =>
    Object.entries(fields).map(([field, label]) => ({
      section,
      field,
      label,
      text: String((c[section as keyof SiteContent] as unknown as Record<string, unknown>)[field] ?? ""),
    })),
  );
  const disciplines = c.services.disciplines.flatMap((d) => {
    const name = CATEGORIES.find((x) => x.slug === d.slug)?.label ?? d.title;
    return [
      { field: `title_${d.slug}`, label: `${name}: title`, text: d.title },
      { field: `tagline_${d.slug}`, label: `${name}: tagline`, text: d.tagline },
      { field: `description_${d.slug}`, label: `${name}: description`, text: d.description },
      { field: `deliverables_${d.slug}`, label: `${name}: what you offer`, text: d.deliverables.join(", ") },
    ].map((x) => ({ section: "services", ...x }));
  });
  const rows = [
    ...c.services.practices.map((p) => ({ section: "services", label: "Practice", text: `${p.title} ${p.text}` })),
    ...c.experience.responsibilities.map((r) => ({ section: "experience", label: "Service at the gym", text: `${r.title} ${r.text}` })),
    ...c.experience.highlights.map((h) => ({ section: "experience", label: "Highlight", text: `${h.title} ${h.text}` })),
    ...c.tools.map((t) => ({ section: "tools", label: "Tool", text: `${t.name} — ${t.use}` })),
    ...c.faq.items.map((f) => ({ section: "faq", label: "Question", text: `${f.q} ${f.a}` })),
  ].map((r) => ({ ...r, field: "" }));
  const wording = ALL_TEXT.map(([key, def]) => ({ section: def.page, field: `copy.${key}`, label: def.label, text: c.copy[key] }));
  return [...own, ...disciplines, ...rows, ...wording].filter((h) => h.text.trim());
}

/** How the visitor sees it: no colouring asterisks, any case, plain quotes. */
const plain = (s: string) => s.replace(/\*/g, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

/* "Where do I change this?" Type words you see on the site and go straight to the field that holds them. */
export function FindText({ content, pageName }: { content: SiteContent; pageName: (section: string) => string }) {
  const [query, setQuery] = useState("");
  const texts = useMemo(() => listTexts(content), [content]);
  const q = plain(query);
  const hits = q.length < 2 ? [] : texts.filter((t) => plain(t.text).includes(q)).sort((a, b) => a.text.length - b.text.length);
  return (
    <div className="a-find">
      <label className="a-search">
        <Search aria-hidden="true" />
        <span className="sr-only">Find any words on the site</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type any words you see on the site…" />
      </label>
      {q.length >= 2 && (
        <ul className="a-find-list" aria-label="Where these words are edited">
          {hits.slice(0, 12).map((h, i) => (
            <li key={i}>
              <Link href={`/admin/content?section=${h.section}${h.field ? `&field=${encodeURIComponent(h.field)}` : ""}`}>
                <span>
                  <strong>{h.text.replace(/\*/g, "")}</strong>
                  <small>
                    {pageName(h.section)} · {h.label}
                  </small>
                </span>
                <ArrowRight aria-hidden="true" />
              </Link>
            </li>
          ))}
          {hits.length === 0 && (
            <li className="a-hint">
              Not found here. If it belongs to one of your projects, change it under <Link href="/admin/projects">My work</Link>.
            </li>
          )}
          {hits.length > 12 && <li className="a-hint">{hits.length - 12} more. Type a few more letters to narrow it down.</li>}
        </ul>
      )}
    </div>
  );
}
