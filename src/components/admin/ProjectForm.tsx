import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Check, LoaderCircle } from "lucide-react";
import { saveProject, useSubmit, type ProjectFormState } from "@/admin/actions";
import { saveStatus } from "@/admin/feedback";
import { More } from "./More";
import { CATEGORIES, getCategory, type CategorySlug } from "@/lib/categories";

export interface ProjectFormValues {
  id?: number;
  title: string;
  slug: string;
  category: CategorySlug;
  type: string;
  summary: string;
  client: string;
  year: string;
  role: string;
  software: string;
  details: Record<string, string>;
  link: string;
  featured: boolean;
  published: boolean;
  collab: boolean;
  sortOrder: number;
}

export function ProjectForm({ initial, hasMedia = false }: { initial: ProjectFormValues; hasMedia?: boolean }) {
  const navigate = useNavigate();
  const isNew = !initial.id;
  const { state, onSubmit, pending, dirty, formProps } = useSubmit<ProjectFormState>(
    saveProject,
    {},
    isNew ? "Project created — now add the final work." : "Saved.",
  );
  // A brand-new project continues straight to its editor, where media can be added.
  useEffect(() => {
    if (isNew && state.ok && state.id) navigate(`/admin/projects/${state.id}`);
  }, [isNew, state, navigate]);

  // Published follows the server: publishing from the banner, or the last file being deleted, updates the box.
  const [published, setPublished] = useState(initial.published);
  const [serverPublished, setServerPublished] = useState(initial.published);
  if (serverPublished !== initial.published) {
    setServerPublished(initial.published);
    setPublished(initial.published);
  }
  const [category, setCategory] = useState<CategorySlug>(initial.category);
  // Kept across category switches so nothing typed is lost.
  const [details, setDetails] = useState<Record<string, string>>(initial.details);
  const def = getCategory(category)!;
  const err = state.errors ?? {};
  const written = def.fields.filter((f) => details[f.key]?.trim()).length;

  return (
    <form onSubmit={onSubmit} className="a-form a-project-form" {...formProps}>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="sortOrder" value={initial.sortOrder} />

      <div className="a-row">
        <label className={`a-field a-field--grow${err.title ? " has-error" : ""}`}>
          <span>Project title *</span>
          <input name="title" defaultValue={initial.title} required maxLength={140} aria-invalid={!!err.title} />
          {err.title && <em>{err.title}</em>}
        </label>
        <label className={`a-field${err.category ? " has-error" : ""}`}>
          <span>Category *</span>
          <select name="category" value={category} onChange={(e) => setCategory(e.target.value as CategorySlug)}>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="a-field">
        <span>Short summary</span>
        <textarea
          name="summary"
          defaultValue={initial.summary}
          rows={2}
          maxLength={400}
          placeholder="One or two sentences shown on cards and at the top of the project page."
        />
      </label>
      <div className="a-checks">
        {isNew ? (
          <p className="a-hint a-hint--box">
            New projects start <strong>hidden</strong>. Once you have added the photo or video, one press puts it on the site.
          </p>
        ) : (
          <label className={`a-check${!hasMedia ? " is-disabled" : ""}${err.published ? " has-error" : ""}`}>
            <input
              type="checkbox"
              name="published"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              disabled={!hasMedia && !published}
            />
            <span>
              <strong>Published</strong>
              <small>
                {hasMedia ? "Visible on the website. Drafts are only visible to you." : "Add the final work in Media first — then this can go live."}
              </small>
              {err.published && <em>{err.published}</em>}
            </span>
          </label>
        )}
        <label className="a-check">
          <input type="checkbox" name="featured" defaultChecked={initial.featured} />
          <span>
            <strong>Featured</strong>
            <small>Leads your work on the home page.</small>
          </span>
        </label>
        <label className="a-check">
          <input type="checkbox" name="collab" defaultChecked={initial.collab} />
          <span>
            <strong>Gym work</strong>
            <small>Shown on the gym page only, not in the main portfolio.</small>
          </span>
        </label>
      </div>

      <More title="More details" note="Type, year, client, role, tools and a link">
        <div className="a-row">
          <label className="a-field a-field--grow">
            <span>{def.typeLabel}</span>
            <input name="type" defaultValue={initial.type} placeholder={def.typeHint} maxLength={120} />
          </label>
          <label className={`a-field${err.year ? " has-error" : ""}`}>
            <span>Year</span>
            <input name="year" defaultValue={initial.year} placeholder="2025" maxLength={20} inputMode="numeric" aria-invalid={!!err.year} />
            {err.year && <em>{err.year}</em>}
          </label>
        </div>
        <div className="a-row">
          <label className="a-field a-field--grow">
            <span>Client</span>
            <input name="client" defaultValue={initial.client} maxLength={120} placeholder="Brand, person or 'Personal project'" />
          </label>
          <label className="a-field a-field--grow">
            <span>My role</span>
            <input name="role" defaultValue={initial.role} maxLength={200} placeholder="e.g. Editor & colorist" />
          </label>
        </div>
        <label className="a-field">
          <span>{def.softwareLabel}</span>
          <input
            name="software"
            defaultValue={initial.software}
            maxLength={400}
            placeholder="Comma separated — e.g. DaVinci Resolve, After Effects"
          />
        </label>
        <label className={`a-field${err.link ? " has-error" : ""}`}>
          <span>
            Project link <small>— optional: the client&apos;s site, YouTube, Behance…</small>
          </span>
          <input name="link" type="url" defaultValue={initial.link} maxLength={300} placeholder="https://" aria-invalid={!!err.link} />
          {err.link && <em>{err.link}</em>}
        </label>
      </More>

      <More
        title="The story behind it"
        note={written ? `${written} of ${def.fields.length} parts written` : "Optional: how you made it, in your own words"}
      >
        <p className="a-hint">
          Each answer becomes its own section on the project page. Leave any you don&apos;t need empty. Blank lines start a new paragraph.
        </p>
        {def.fields.map((f, i) => (
          <label key={f.key} className="a-field">
            <span>
              {f.label}
              {i === 0 && <small> — shown as the brief, in large type</small>}
            </span>
            <textarea
              name={`d_${f.key}`}
              rows={i === 0 ? 2 : 3}
              maxLength={4000}
              placeholder={f.hint}
              value={details[f.key] ?? ""}
              onChange={(e) => setDetails((d) => ({ ...d, [f.key]: e.target.value }))}
            />
          </label>
        ))}
      </More>

      <More title="Web address" note="Made from the title; change it only if you need to">
        <label className="a-field">
          <span>
            Web address <small>— /work/{category}/…</small>
          </span>
          <input
            name="slug"
            defaultValue={initial.slug}
            maxLength={80}
            placeholder="made from the title"
            pattern="[a-z0-9\-]*"
            title="Lower-case letters, numbers and dashes"
          />
        </label>
      </More>

      <div className={`a-savebar${dirty ? " is-dirty" : ""}`}>
        <span className="a-savebar-status" aria-live="polite">
          {isNew ? (pending ? "Creating…" : "Fill in the basics, then create") : saveStatus(dirty, pending)}
        </span>
        <button className="a-btn a-btn--primary" disabled={pending || (!isNew && !dirty)}>
          {pending ? <LoaderCircle className="spin" /> : <Check />}
          {isNew ? "Create project" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
