import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, ExternalLink, MousePointerClick, Plus } from "lucide-react";
import Link from "@/components/Link";
import { CATEGORIES } from "@/lib/categories";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS } from "@/lib/content-types";
import type { AdminContentPayload } from "@/lib/payloads";
import { RefreshContext, useApi } from "@/lib/useApi";
import { RowsEditor, SectionForm } from "@/components/admin/ContentForms";
import { SectionMediaField } from "@/components/admin/SectionMediaField";
import { CopyFields } from "@/components/admin/CopyFields";
import { FindText } from "@/components/admin/FindText";
import { More } from "@/components/admin/More";
import { HistoryMenu } from "@/components/admin/HistoryMenu";
import { isSection, ON_HOME, SECTIONS, THEME_PRESETS, type SectionId } from "@/admin/site-parts";
import { AdminError, AdminLoading, useAdminTitle } from "./AdminLayout";

export default function ContentAdmin() {
  useAdminTitle("Edit site");
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data, error, reload } = useApi<AdminContentPayload>("/api/admin/content");

  // One section at a time; without one, the overview. Old links like /admin/content#contact still land on the right one.
  const fromHash = hash.slice(1);
  const asked = params.get("section") || fromHash;
  const active = isSection(asked) ? asked : asked === "copy" ? "menu" : null;
  const field = params.get("field") ?? "";
  useEffect(() => {
    if (!params.get("section") && isSection(fromHash)) navigate(`/admin/content?section=${fromHash}`, { replace: true });
  }, [params, fromHash, navigate]);
  // After restoring a version, the forms (which show what's saved) remount once the restored text arrives.
  const [version, setVersion] = useState(0);
  const [awaiting, setAwaiting] = useState<AdminContentPayload | null>(null);
  if (awaiting && data && data !== awaiting) {
    setAwaiting(null);
    setVersion((v) => v + 1);
  }
  // Coming from the search: go to the exact field, opening its folded group if needed.
  const loaded = !!data;
  useEffect(() => {
    if (!loaded) return;
    const input = field ? document.querySelector<HTMLElement>(`[name="${CSS.escape(field)}"]`) : null;
    if (!input) return;
    input.closest("details")?.setAttribute("open", "");
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: "center" });
  }, [active, field, loaded]);

  if (error) return <AdminError message={error.message} />;
  if (!data) return <AdminLoading />;
  const c = data.content;
  const maxMb = data.maxUploadMb;
  const slot = (target: string) => data.slots[target] ?? null;
  const show = (id: SectionId) => active === id;
  const page = SECTIONS.find((s) => s.id === active);
  if (!page) return <Overview content={c} />;
  // Pages made only of wording share one history; the others have their own.
  const historyKey = WORDS_ONLY.includes(page.id) ? "copy" : page.id;
  return (
    <RefreshContext.Provider value={reload}>
      <header className="a-head">
        <div>
          <Link href="/admin/content" className="a-back">
            <ArrowLeft /> Edit site
          </Link>
          <h1>{page.label}</h1>
          <p className="a-muted">
            {page.about}. Saving updates the site straight away. In headings, <code>*asterisks*</code> colour the words between them.
          </p>
        </div>
        <div className="a-head-actions">
          <HistoryMenu
            key={historyKey}
            section={historyKey}
            label={historyKey === "copy" ? "Headings, buttons and labels" : page.label}
            onRestored={() => {
              setAwaiting(data);
              reload();
            }}
          />
          <a href={page.live} target="_blank" rel="noopener" className="a-btn a-btn--ghost a-btn--sm">
            <ExternalLink /> See it on the site
          </a>
        </div>
      </header>

      <div key={`${active}:${version}`} className="a-sections">
        {/* ---------------- Hero ---------------- */}
        {show("profile") && (
          <section id="profile" className="a-card a-section">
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
                <span>Location (optional)</span>
                <input name="location" defaultValue={c.profile.location} maxLength={80} placeholder="e.g. Kathmandu, Nepal" />
              </label>
              <CopyFields page="profile" copy={c.copy} />
            </SectionForm>
          </section>
        )}

        {/* ---------------- Showreel ---------------- */}
        {show("showreel") && (
          <section id="showreel" className="a-card a-section">
            <SectionMediaField
              target="showreel"
              media={slot("showreel")}
              label="Showreel video"
              hint="Appears as its own section right after the hero. Upload an MP4 or paste a YouTube / Vimeo link. Leave empty to hide the section."
              maxMb={maxMb}
            />
            <SectionForm section="showreel">
              <div className="a-row">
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
          </section>
        )}

        {/* ---------------- Wording-only pages ---------------- */}
        {(show("work") || show("menu") || show("projects") || show("seo")) && (
          <section className="a-card a-section">
            {show("work") && (
              <p className="a-inline-actions">
                <Link href="/admin/projects" className="a-btn a-btn--ghost a-btn--sm">
                  Change the projects themselves
                </Link>
              </p>
            )}
            <SectionForm section="copy">
              <CopyFields page={active as "work" | "menu" | "projects" | "seo"} copy={c.copy} />
            </SectionForm>
          </section>
        )}

        {/* ---------------- Expertise ---------------- */}
        {show("services") && (
          <section id="services" className="a-card a-section">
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
              <CopyFields page="services" copy={c.copy} />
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
          </section>
        )}

        {/* ---------------- Gym ---------------- */}
        {show("experience") && (
          <section id="experience" className="a-card a-section">
            <p className="a-hint">
              The gym has a page of its own at <code>/gym</code>, with a short introduction on the home page. Projects marked &ldquo;Gym work&rdquo;
              appear only there.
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
                <input
                  name="letterCaption"
                  defaultValue={c.experience.letterCaption}
                  maxLength={160}
                  placeholder="e.g. Letter from the gym owner, 2025"
                />
              </label>
              <label className="a-field">
                <span>Line under the certificate (optional)</span>
                <input
                  name="certificateCaption"
                  defaultValue={c.experience.certificateCaption}
                  maxLength={160}
                  placeholder="e.g. Certificate of appreciation, 2026"
                />
              </label>
              <More title="The gym's social accounts" note="Shown as icons beside its name">
                <p className="a-hint">Where the work was published. Type a handle (@name) or paste the link. Shown as icons on the gym page.</p>
                <div className="a-socials">
                  {SOCIAL_PLATFORMS.map((p) => (
                    <label key={p} className="a-field">
                      <span>{SOCIAL_LABELS[p]}</span>
                      <input
                        name={`gym_social_${p}`}
                        defaultValue={c.experience.socials.find((s) => s.platform === p)?.url ?? ""}
                        placeholder="@handle or https://"
                        maxLength={300}
                      />
                    </label>
                  ))}
                </div>
              </More>
              <More title="Services" note="What you did there">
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
              </More>
              <More title="The gym page" note="Its name in the menu, the full story and highlights">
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
              </More>
              <CopyFields page="experience" copy={c.copy} />
            </SectionForm>
          </section>
        )}

        {/* ---------------- About ---------------- */}
        {show("about") && (
          <section id="about" className="a-card a-section">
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
          </section>
        )}

        {/* ---------------- Tools ---------------- */}
        {show("tools") && (
          <section id="tools" className="a-card a-section">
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
              <CopyFields page="tools" copy={c.copy} />
            </SectionForm>
          </section>
        )}

        {/* ---------------- FAQ ---------------- */}
        {show("faq") && (
          <section id="faq" className="a-card a-section">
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
                <label className="a-field a-field--grow">
                  <span>Heading</span>
                  <input name="title" defaultValue={c.faq.title} maxLength={140} />
                </label>
              </div>
            </SectionForm>
          </section>
        )}

        {/* ---------------- Contact ---------------- */}
        {show("contact") && (
          <section id="contact" className="a-card a-section">
            <p className="a-hint">
              Shown in the hero, contact section and footer. For social accounts, type your handle (@name) or paste the link. Empty fields are hidden
              on the site.
            </p>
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
                    <input
                      name={`social_${p}`}
                      defaultValue={c.contact.socials.find((s) => s.platform === p)?.url ?? ""}
                      placeholder="@handle or https://"
                      maxLength={300}
                    />
                  </label>
                ))}
              </div>
              <CopyFields page="contact" copy={c.copy} />
            </SectionForm>
            <SectionMediaField
              target="contact"
              media={slot("contact")}
              label="Image or video beside the form"
              hint="Optional — e.g. a behind-the-scenes photo. Shown under your contact details."
              maxMb={maxMb}
            />
          </section>
        )}

        {/* ---------------- Theme ---------------- */}
        {show("theme") && (
          <section id="theme" className="a-card a-section">
            <p className="a-hint">
              Every colour on the public site is mixed from these two — the brand colour (headers, dark chapters) and the accent (buttons,
              highlights). The admin panel keeps its own colours, whatever you pick here.
            </p>
            <ThemeForm theme={c.theme} />
          </section>
        )}
      </div>
    </RefreshContext.Provider>
  );
}

const WORDS_ONLY: readonly SectionId[] = ["work", "menu", "projects", "seo"];

/* Where to start: search for any words, or pick a part of the site from top to bottom. */
function Overview({ content }: { content: AdminContentPayload["content"] }) {
  const cards = (list: readonly (typeof SECTIONS)[number][], numbered: boolean) => (
    <ul className="a-parts">
      {list.map((s, i) => (
        <li key={s.id}>
          <Link href={`/admin/content?section=${s.id}`}>
            {numbered && <b aria-hidden="true">{i + 1}</b>}
            <span>
              <strong>{s.label}</strong>
              <small>{s.about}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <header className="a-head">
        <div>
          <h1>Edit the site</h1>
          <p className="a-muted">Change it on the page itself, search for the words, or pick a part of the site.</p>
        </div>
      </header>
      <Link href="/admin/content/visual" className="a-visual-card">
        <span className="a-visual-icon">
          <MousePointerClick aria-hidden="true" />
        </span>
        <span>
          <strong>Edit on the page</strong>
          <small>Your real site, right here. Click any text to type on it, or any photo or video to swap it. Nothing goes live until you press Save.</small>
        </span>
        <ArrowRight aria-hidden="true" />
      </Link>
      <FindText content={content} pageName={(id) => SECTIONS.find((s) => s.id === id)?.label ?? id} />
      <h2 className="a-parts-title">The home page, top to bottom</h2>
      {cards(SECTIONS.slice(0, ON_HOME), true)}
      <h2 className="a-parts-title">Everywhere</h2>
      {cards(SECTIONS.slice(ON_HOME), false)}
    </>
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
