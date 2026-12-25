import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ExternalLink, Plus } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES } from "@/lib/categories";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS, type SiteCopy } from "@/lib/content-types";
import type { AdminContentPayload } from "@/lib/payloads";
import { RefreshContext, useApi } from "@/lib/useApi";
import { RowsEditor, SectionForm } from "@/components/admin/ContentForms";
import { SectionMediaField } from "@/components/admin/SectionMediaField";
import { HistoryMenu } from "@/components/admin/HistoryMenu";
import { AdminError, AdminLoading, useAdminTitle } from "./AdminLayout";
const SECTIONS = [
  ["profile", "Hero"],
  ["showreel", "Showreel"],
  ["services", "Expertise"],
  ["experience", "Gym"],
  ["about", "About"],
  ["tools", "Tools"],
  ["faq", "FAQ"],
  ["contact", "Contact"],
  ["copy", "Headings & text"],
  ["theme", "Theme"],
] as const;

/* A few ready-made pairs, so picking a theme doesn't mean hunting for hex codes. */
const THEME_PRESETS: { name: string; teal: string; accent: string }[] = [
  { name: "Teal & amber (default)", teal: "#00655f", accent: "#f08a3c" },
  { name: "Midnight & gold", teal: "#0b2a4a", accent: "#f7c873" },
  { name: "Forest & copper", teal: "#1e4d2b", accent: "#c97a4a" },
  { name: "Plum & rose", teal: "#3b1f3d", accent: "#e8738a" },
  { name: "Charcoal & electric blue", teal: "#222427", accent: "#3fa3ff" },
];

/* Groups of editable interface copy, in page order. */
const COPY_GROUPS: { title: string; fields: [keyof SiteCopy, string, "line" | "text"][] }[] = [
  {
    title: "Search & sharing",
    fields: [
      ["seoTitle", "Page title (browser tab & Google)", "line"],
      ["seoDescription", "Description (Google & link previews)", "text"],
    ],
  },
  {
    title: "Hero",
    fields: [
      ["heroPrimaryCta", "Main button", "line"],
      ["heroSecondaryCta", "Second button", "line"],
    ],
  },
  {
    title: "Expertise",
    fields: [
      ["expertiseLabel", "Small label", "line"],
      ["expertiseTitle", "Heading", "line"],
      ["expertiseCta", "Link text", "line"],
    ],
  },
  {
    title: "Selected work",
    fields: [
      ["workLabel", "Small label", "line"],
      ["workTitle", "Heading", "line"],
      ["workCta", "Link text", "line"],
      ["workEmpty", "Shown when there's no work yet", "line"],
    ],
  },
  {
    title: "Gym",
    fields: [["experienceLabel", "Small label", "line"]],
  },
  {
    title: "About",
    fields: [
      ["aboutLabel", "Small label", "line"],
      ["aboutFollow", "Social links label", "line"],
    ],
  },
  {
    title: "Tools",
    fields: [
      ["toolsLabel", "Small label", "line"],
      ["toolsTitle", "Heading", "line"],
      ["toolsLede", "Intro line", "text"],
    ],
  },
  {
    title: "Contact",
    fields: [
      ["contactLabel", "Small label", "line"],
      ["contactTitle", "Heading", "line"],
      ["contactLede", "Intro paragraph", "text"],
      ["contactSuccess", "Message after sending", "text"],
      ["contactReply", "Reply time (e.g. “within 24 hours”)", "line"],
    ],
  },
  {
    title: "Other pages",
    fields: [
      ["workPageTitle", "Work page — heading", "line"],
      ["workPageLede", "Work page — intro", "text"],
      ["categoryCta", "Discipline pages — closing line ({service} is replaced)", "line"],
      ["projectCta", "Project pages — closing line", "line"],
      ["footerNote", "Footer — line after your name", "line"],
    ],
  },
];

/* Where each section lives on the public site. */
const LIVE: Record<SectionId, string> = {
  profile: "/",
  showreel: "/#showreel",
  services: "/#expertise",
  experience: "/gym",
  about: "/#about",
  tools: "/#tools",
  faq: "/#faq",
  contact: "/#contact",
  copy: "/",
  theme: "/",
};

type SectionId = (typeof SECTIONS)[number][0];
const isSection = (s: string): s is SectionId => SECTIONS.some(([id]) => id === s);

export default function ContentAdmin() {
  useAdminTitle("Site content");
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data, error, reload } = useApi<AdminContentPayload>("/api/admin/content");

  // One section at a time. Old links like /admin/content#contact still land on the right one.
  const fromHash = hash.slice(1);
  const requested = params.get("section") ?? "";
  const active: SectionId = isSection(requested) ? requested : isSection(fromHash) ? fromHash : "profile";
  useEffect(() => {
    if (!requested && isSection(fromHash)) navigate(`/admin/content?section=${fromHash}`, { replace: true });
  }, [requested, fromHash, navigate]);
  // After restoring a version, the forms (which show what's saved) remount once the restored text arrives.
  const [version, setVersion] = useState(0);
  const [awaiting, setAwaiting] = useState<AdminContentPayload | null>(null);
  if (awaiting && data && data !== awaiting) {
    setAwaiting(null);
    setVersion((v) => v + 1);
  }
  // On narrow screens the tab strip scrolls; keep the current tab in view.
  const loaded = !!data;
  useEffect(() => {
    if (loaded) document.querySelector('.a-toc [aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [active, loaded]);

  if (error) return <AdminError message={error.message} />;
  if (!data) return <AdminLoading />;
  const c = data.content;
  const maxMb = data.maxUploadMb;
  const slot = (target: string) => data.slots[target] ?? null;
  const show = (id: SectionId) => active === id;
  const activeLabel = SECTIONS.find(([id]) => id === active)![1];
  return (
    <RefreshContext.Provider value={reload}>
      <header className="a-head">
        <div>
          <p className="a-eyebrow">Site content</p>
          <h1>Words, pictures &amp; video</h1>
          <p className="a-muted">
            Pick a section, edit, save — it updates the live site immediately. In headings, wrap words in <code>*asterisks*</code> to
            colour them teal.
          </p>
        </div>
        <div className="a-head-actions">
          <HistoryMenu
            section={active}
            label={activeLabel}
            onRestored={() => {
              setAwaiting(data);
              reload();
            }}
          />
          <a href={LIVE[active]} target="_blank" rel="noopener" className="a-btn a-btn--ghost a-btn--sm">
            <ExternalLink /> See it on the site
          </a>
        </div>
      </header>

      <nav className="a-toc" aria-label="Sections">
        {SECTIONS.map(([id, label]) => (
          <Link key={id} href={`/admin/content?section=${id}`} aria-current={active === id ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      <div key={`${active}:${version}`} className="a-sections">
      {/* ---------------- Hero ---------------- */}
      {show("profile") && <section id="profile" className="a-card a-section">
        <h2 className="a-card-title">Hero</h2>
        <SectionMediaField
          target="profile"
          media={slot("profile")}
          label="Your photo"
          hint="The picture at the top of the home page, shown still and uncropped. It's also used in About until you add a different one there. A vertical photo (4:5) works best."
          maxMb={maxMb}
          imagesOnly
          allowEmbed={false}
        />
        <SectionForm section="profile">
          <label className="a-field">
            <span>Your name *</span>
            <input name="name" defaultValue={c.profile.name} required maxLength={80} />
          </label>
          <div className="a-row">
            <label className="a-field">
              <span>Greeting</span>
              <input name="greeting" defaultValue={c.profile.greeting} maxLength={40} placeholder="Hi, I'm" />
            </label>
            <label className="a-field a-field--grow">
              <span>Tagline</span>
              <input name="tagline" defaultValue={c.profile.tagline} maxLength={160} />
            </label>
          </div>
          <label className="a-field">
            <span>Professional introduction</span>
            <textarea name="intro" defaultValue={c.profile.intro} rows={2} maxLength={300} />
          </label>
          <label className="a-field">
            <span>Short description</span>
            <textarea name="description" defaultValue={c.profile.description} rows={3} maxLength={600} />
          </label>
          <label className="a-field">
            <span>Location (optional)</span>
            <input name="location" defaultValue={c.profile.location} maxLength={80} placeholder="e.g. Kathmandu, Nepal" />
          </label>
        </SectionForm>
      </section>}

      {/* ---------------- Showreel ---------------- */}
      {show("showreel") && <section id="showreel" className="a-card a-section">
        <h2 className="a-card-title">Showreel</h2>
        <SectionMediaField
          target="showreel"
          media={slot("showreel")}
          label="Showreel video"
          hint="Appears as its own section right after the hero. Upload an MP4 or paste a YouTube / Vimeo link. Leave empty to hide the section."
          maxMb={maxMb}
        />
        <SectionForm section="showreel">
          <div className="a-row">
            <label className="a-field">
              <span>Small label</span>
              <input name="label" defaultValue={c.showreel.label} maxLength={60} />
            </label>
            <label className="a-field a-field--grow">
              <span>Heading</span>
              <input name="title" defaultValue={c.showreel.title} maxLength={140} />
            </label>
          </div>
          <label className="a-field">
            <span>Caption (optional)</span>
            <input name="caption" defaultValue={c.showreel.caption} maxLength={400} />
          </label>
        </SectionForm>
      </section>}

      {/* ---------------- Expertise ---------------- */}
      {show("services") && <section id="services" className="a-card a-section">
        <h2 className="a-card-title">Creative expertise</h2>
        <p className="a-hint">Each discipline can show your own image or short video loop instead of the drawn illustration.</p>
        <div className="a-slots">
          {CATEGORIES.map((cat) => (
            <SectionMediaField
              key={cat.slug}
              target={`discipline:${cat.slug}`}
              media={slot(`discipline:${cat.slug}`)}
              label={`${cat.index} · ${cat.label}`}
              hint="Used on the home tile and the discipline page."
              maxMb={maxMb}
              allowEmbed={false}
            />
          ))}
        </div>
        <SectionForm section="services">
          <label className="a-field">
            <span>Introduction</span>
            <textarea name="intro" defaultValue={c.services.intro} rows={3} maxLength={800} />
          </label>
          <div className="a-disciplines">
            {CATEGORIES.map((cat) => {
              const d = c.services.disciplines.find((x) => x.slug === cat.slug);
              return (
                <fieldset key={cat.slug} className="a-fieldset">
                  <legend>
                    {cat.index} · {cat.label}
                  </legend>
                  <div className="a-row">
                    <label className="a-field a-field--grow">
                      <span>Title</span>
                      <input name={`title_${cat.slug}`} defaultValue={d?.title} maxLength={60} />
                    </label>
                    <label className="a-field a-field--grow">
                      <span>Tagline</span>
                      <input name={`tagline_${cat.slug}`} defaultValue={d?.tagline} maxLength={120} />
                    </label>
                  </div>
                  <label className="a-field">
                    <span>Description</span>
                    <textarea name={`description_${cat.slug}`} defaultValue={d?.description} rows={3} maxLength={600} />
                  </label>
                  <label className="a-field">
                    <span>What you offer (one per line)</span>
                    <textarea name={`deliverables_${cat.slug}`} defaultValue={d?.deliverables.join("\n")} rows={4} maxLength={1000} />
                  </label>
                </fieldset>
              );
            })}
          </div>
          <h3 className="a-subhead">Also part of the practice</h3>
          <RowsEditor
            name="practices"
            addLabel="Add a practice"
            max={6}
            initial={c.services.practices.map((p) => ({ title: p.title, text: p.text }))}
            fields={[
              { key: "title", label: "Title", placeholder: "Visual Storytelling", max: 80 },
              { key: "text", label: "Description", multiline: true, max: 300 },
            ]}
          />
        </SectionForm>
      </section>}

      {/* ---------------- Gym ---------------- */}
      {show("experience") && <section id="experience" className="a-card a-section">
        <h2 className="a-card-title">Gym</h2>
        <p className="a-hint">
          The gym has a page of its own at <code>/gym</code>, with a short introduction on the home page. Projects marked &ldquo;Gym
          work&rdquo; appear only there.
        </p>
        <p className="a-inline-actions">
          <Link href="/admin/projects/new?gym=1" className="a-btn a-btn--ghost a-btn--sm">
            <Plus /> Add a gym project
          </Link>
          <Link href="/admin/projects" className="a-btn a-btn--ghost a-btn--sm">
            All projects
          </Link>
        </p>
        <SectionMediaField
          target="experience"
          media={slot("experience")}
          label="Logo"
          hint="Optional — shown next to the gym's name. A square image fills it best; others are shown whole, not cropped."
          maxMb={maxMb}
        />
        <SectionMediaField
          target="letter"
          media={slot("letter")}
          label="Proof of work — your letter"
          hint="A photo or scan of the experience / recommendation letter. Shown in the gym section on the home page and at the end of the gym page; tapping it opens it full size."
          maxMb={maxMb}
          allowEmbed={false}
        />
        <SectionMediaField
          target="certificate"
          media={slot("certificate")}
          label="Certificate"
          hint="A photo or scan of your certificate from the gym. Shown with the letter in the gym section; tapping it opens it full size."
          maxMb={maxMb}
          allowEmbed={false}
        />
        <SectionForm section="experience">
          <label className="a-field">
            <span>Tagline</span>
            <input name="title" defaultValue={c.experience.title} maxLength={160} />
          </label>
          <label className="a-field">
            <span>Short description (home page and gym page)</span>
            <textarea name="description" defaultValue={c.experience.description} rows={3} maxLength={1200} />
          </label>
          <div className="a-row">
            <label className="a-field a-field--grow">
              <span>Gym name</span>
              <input name="organisation" defaultValue={c.experience.organisation} maxLength={120} placeholder="e.g. Freedom Fitness" />
            </label>
            <label className="a-field">
              <span>Months</span>
              <input name="months" type="number" min={0} max={600} defaultValue={c.experience.months} />
            </label>
            <label className="a-field a-field--grow">
              <span>Joined – ended</span>
              <input name="period" defaultValue={c.experience.period} maxLength={80} placeholder="e.g. Jan 2024 – Jan 2025" />
            </label>
          </div>
          <label className="a-field">
            <span>Line under the letter (optional)</span>
            <input name="letterCaption" defaultValue={c.experience.letterCaption} maxLength={160} placeholder="e.g. Letter from the gym owner, 2025" />
          </label>
          <label className="a-field">
            <span>Line under the certificate (optional)</span>
            <input name="certificateCaption" defaultValue={c.experience.certificateCaption} maxLength={160} placeholder="e.g. Certificate of appreciation, 2026" />
          </label>
          <h3 className="a-subhead">The collaboration&apos;s social accounts</h3>
          <p className="a-hint">Where the work was published. Type a handle (@name) or paste the link. Shown as icons on the gym page.</p>
          <div className="a-socials">
            {SOCIAL_PLATFORMS.map((p) => (
              <label key={p} className="a-field">
                <span>{SOCIAL_LABELS[p]}</span>
                <input name={`gym_social_${p}`} defaultValue={c.experience.socials.find((s) => s.platform === p)?.url ?? ""} placeholder="@handle or https://" maxLength={300} />
              </label>
            ))}
          </div>
          <h3 className="a-subhead">Services (what you did there)</h3>
          <RowsEditor
            name="responsibilities"
            addLabel="Add a service"
            max={8}
            initial={c.experience.responsibilities.map((r) => ({ title: r.title, text: r.text }))}
            fields={[
              { key: "title", label: "Service", placeholder: "Videography", max: 80 },
              { key: "text", label: "Short note under the service (optional)", multiline: true, max: 400 },
            ]}
          />
          <h3 className="a-subhead">Only on the gym page</h3>
          <div className="a-row">
            <label className="a-field">
              <span>Name in the menu</span>
              <input name="navLabel" defaultValue={c.experience.navLabel} maxLength={24} placeholder="Gym" />
            </label>
            <label className="a-field a-field--grow">
              <span>Heading above the projects</span>
              <input name="workTitle" defaultValue={c.experience.workTitle} maxLength={140} />
            </label>
          </div>
          <label className="a-field">
            <span>The full story (optional, blank line between paragraphs)</span>
            <textarea name="story" defaultValue={c.experience.story} rows={6} maxLength={5000} />
          </label>
          <h3 className="a-subhead">Highlights (optional)</h3>
          <p className="a-hint">Moments or results worth pointing out, e.g. an event you covered. Hidden while empty.</p>
          <RowsEditor
            name="highlights"
            addLabel="Add a highlight"
            max={8}
            initial={c.experience.highlights.map((h) => ({ title: h.title, text: h.text }))}
            fields={[
              { key: "title", label: "Title", max: 80 },
              { key: "text", label: "Description (optional)", multiline: true, max: 400 },
            ]}
          />
        </SectionForm>
      </section>}

      {/* ---------------- About ---------------- */}
      {show("about") && <section id="about" className="a-card a-section">
        <h2 className="a-card-title">About me</h2>
        <SectionMediaField
          target="about"
          media={slot("about")}
          label="About photo or video"
          hint="A second, more candid photo or a silent loop. If empty, the hero portrait is reused."
          maxMb={maxMb}
          allowEmbed={false}
        />
        <SectionForm section="about">
          <label className="a-field">
            <span>Title</span>
            <input name="title" defaultValue={c.about.title} maxLength={120} />
          </label>
          <label className="a-field">
            <span>Your story (blank line between paragraphs)</span>
            <textarea name="body" defaultValue={c.about.body} rows={9} maxLength={5000} />
          </label>
        </SectionForm>
      </section>}

      {/* ---------------- Tools ---------------- */}
      {show("tools") && <section id="tools" className="a-card a-section">
        <h2 className="a-card-title">Tools &amp; software</h2>
        <p className="a-hint">Shown as end credits. No skill percentages — just what each tool is for.</p>
        <SectionForm section="tools">
          <RowsEditor
            name="tools"
            addLabel="Add a tool"
            max={16}
            initial={c.tools.map((t) => ({ name: t.name, use: t.use }))}
            fields={[
              { key: "name", label: "Software", placeholder: "DaVinci Resolve", max: 60 },
              { key: "use", label: "Used for", placeholder: "Color grading & editing", max: 80 },
            ]}
          />
        </SectionForm>
      </section>}

      {/* ---------------- FAQ ---------------- */}
      {show("faq") && <section id="faq" className="a-card a-section">
        <h2 className="a-card-title">Questions &amp; answers</h2>
        <p className="a-hint">
          Shown on the home and contact pages, in this order. Use the arrows to move a question. Remove them all to hide the section.
        </p>
        <SectionForm section="faq">
          <RowsEditor
            name="items"
            addLabel="Add a question"
            max={30}
            stacked
            initial={c.faq.items.map((f) => ({ q: f.q, a: f.a }))}
            fields={[
              { key: "q", label: "Question", placeholder: "How do I start a project?", max: 200 },
              { key: "a", label: "Answer (blank line between paragraphs)", multiline: true, rows: 4, max: 2000 },
            ]}
          />
          <h3 className="a-subhead">Heading</h3>
          <div className="a-row">
            <label className="a-field">
              <span>Small label</span>
              <input name="label" defaultValue={c.faq.label} maxLength={60} />
            </label>
            <label className="a-field a-field--grow">
              <span>Heading</span>
              <input name="title" defaultValue={c.faq.title} maxLength={140} />
            </label>
          </div>
          <label className="a-field">
            <span>Intro line</span>
            <textarea name="lede" defaultValue={c.faq.lede} rows={2} maxLength={400} />
          </label>
        </SectionForm>
      </section>}

      {/* ---------------- Contact ---------------- */}
      {show("contact") && <section id="contact" className="a-card a-section">
        <h2 className="a-card-title">Contact &amp; socials</h2>
        <p className="a-hint">Shown in the hero, contact section and footer. For social accounts, type your handle (@name) or paste the link. Empty fields are hidden on the site.</p>
        <SectionForm section="contact">
          <label className="a-field">
            <span>Gmail / email address</span>
            <input name="email" type="email" defaultValue={c.contact.email} maxLength={200} placeholder="you@gmail.com" />
          </label>
          <div className="a-row">
            <label className="a-field a-field--grow">
              <span>Phone number</span>
              <input name="phone" type="tel" defaultValue={c.contact.phone} maxLength={40} placeholder="+977 98…" />
            </label>
            <label className="a-field a-field--grow">
              <span>WhatsApp (if different)</span>
              <input name="whatsapp" type="tel" defaultValue={c.contact.whatsapp} maxLength={40} placeholder="Include country code" />
            </label>
          </div>
          <div className="a-socials">
            {SOCIAL_PLATFORMS.map((p) => (
              <label key={p} className="a-field">
                <span>{SOCIAL_LABELS[p]}</span>
                <input name={`social_${p}`} defaultValue={c.contact.socials.find((s) => s.platform === p)?.url ?? ""} placeholder="@handle or https://" maxLength={300} />
              </label>
            ))}
          </div>
        </SectionForm>
        <SectionMediaField
          target="contact"
          media={slot("contact")}
          label="Image or video beside the form"
          hint="Optional — e.g. a behind-the-scenes photo. Shown under your contact details."
          maxMb={maxMb}
        />
      </section>}

      {/* ---------------- Copy ---------------- */}
      {show("copy") && <section id="copy" className="a-card a-section">
        <h2 className="a-card-title">Headings &amp; text</h2>
        <p className="a-hint">
          All the remaining words on the site. Wrap words in <code>*asterisks*</code> to colour them teal. Clear a field to bring back
          the original wording.
        </p>
        <SectionForm section="copy">
          <div className="a-disciplines">
            {COPY_GROUPS.map((g) => (
              <fieldset key={g.title} className="a-fieldset">
                <legend>{g.title}</legend>
                {g.fields.map(([key, label, kind]) => (
                  <label key={key} className="a-field">
                    <span>{label}</span>
                    {kind === "text" ? (
                      <textarea name={key} defaultValue={c.copy[key]} rows={3} maxLength={400} />
                    ) : (
                      <input name={key} defaultValue={c.copy[key]} maxLength={200} />
                    )}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </SectionForm>
      </section>}

      {/* ---------------- Theme ---------------- */}
      {show("theme") && <section id="theme" className="a-card a-section">
        <h2 className="a-card-title">Theme &amp; colours</h2>
        <p className="a-hint">
          Every colour on the public site is mixed from these two — the brand colour (headers, dark chapters) and the accent (buttons,
          highlights). The admin panel keeps its own colours, whatever you pick here.
        </p>
        <ThemeForm theme={c.theme} />
      </section>}
      </div>
    </RefreshContext.Provider>
  );
}

function ThemeForm({ theme }: { theme: { teal: string; accent: string } }) {
  const [teal, setTeal] = useState(theme.teal);
  const [accent, setAccent] = useState(theme.accent);
  return (
    <SectionForm section="theme">
      <div className="a-row">
        <label className="a-field a-color-field">
          <span>Brand colour</span>
          <span className="a-color-pick">
            <input type="color" name="teal" value={teal} onChange={(e) => setTeal(e.target.value)} />
            <input value={teal} onChange={(e) => setTeal(e.target.value)} maxLength={7} pattern="#[0-9a-fA-F]{6}" />
          </span>
        </label>
        <label className="a-field a-color-field">
          <span>Accent colour</span>
          <span className="a-color-pick">
            <input type="color" name="accent" value={accent} onChange={(e) => setAccent(e.target.value)} />
            <input value={accent} onChange={(e) => setAccent(e.target.value)} maxLength={7} pattern="#[0-9a-fA-F]{6}" />
          </span>
        </label>
      </div>
      <h3 className="a-subhead">Or pick a pair</h3>
      <div className="a-swatches">
        {THEME_PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            className="a-swatch"
            title={p.name}
            onClick={() => {
              setTeal(p.teal);
              setAccent(p.accent);
            }}
          >
            <span style={{ background: p.teal }} />
            <span style={{ background: p.accent }} />
          </button>
        ))}
      </div>
    </SectionForm>
  );
}
