import { CATEGORIES, disciplineName, fieldText, getCategory, isCategory } from "@/lib/categories";
import { liteOf, portfolioOnly, projectHref, toCard } from "@/lib/cards";
import { paragraphs } from "@/lib/format";
import { GYM_PATH, gymDescription, gymName, gymPeriod } from "@/lib/gym";
import { categoryDescription, contactDescription, pageTitle, projectDescription, SITE_NAME as SITE, workDescription } from "@/lib/seo";
import type { Services } from "@/lib/content-types";
import type { ProjectPayload, SitePayload } from "@/lib/payloads";
import type { Media, MediaLite, Project, ProjectWithMedia } from "@/lib/types";
import { getContent } from "./content";
import { getMedia } from "./media";
import { countByCategory, getProjectBySlug, listProjects, neighbours } from "./projects";

/** The picture in the browser tab, used in the hero until a photo is uploaded in the admin. */
const DEFAULT_PORTRAIT: MediaLite = { kind: "image", src: "/profile.webp", poster: "", thumb: "", width: 512, height: 512, duration: 0, alt: "", caption: "" };

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const FULL_NAME = "Aadarsh Sah";

/* Builds what the public site needs, in one go — served as JSON and embedded in the HTML. */
export async function buildSitePayload(): Promise<SitePayload> {
  const content = await getContent();
  const { profile, about, experience, contact, services, showreel } = content;
  // The database is a network away on Vercel: ask for everything at once rather than one after another.
  const slot = async (id: number | null | undefined, alt?: string) => liteOf(await getMedia(id), alt);
  const [ownPhoto, aboutPhoto, experienceMedia, letter, certificate, contactMedia, reel, disciplines, counts, projects] = await Promise.all([
    slot(profile.portraitId, profile.name),
    slot(about.portraitId, profile.name),
    slot(experience.mediaId, experience.organisation),
    slot(experience.letterId, `Letter from ${experience.organisation || "the collaboration"}`),
    slot(experience.certificateId, `Certificate from ${experience.organisation || "the collaboration"}`),
    slot(contact.mediaId),
    slot(showreel.mediaId, "Showreel"),
    Promise.all(CATEGORIES.map(async (c) => [c.slug, await slot(services.disciplines.find((d) => d.slug === c.slug)?.mediaId, c.label)] as const)),
    countByCategory(),
    listProjects({ publishedOnly: true }),
  ]);
  const hero = ownPhoto ?? { ...DEFAULT_PORTRAIT, alt: profile.name };
  return {
    content,
    counts,
    slots: {
      hero,
      about: aboutPhoto ?? (hero.kind !== "embed" ? hero : null),
      experience: experienceMedia,
      letter,
      certificate,
      contact: contactMedia,
      showreel: reel,
      disciplines: Object.fromEntries(disciplines),
    },
    projects: projects.map((p) => ({ ...toCard(p), categoryLabel: disciplineName(services, p.category) })),
  };
}

/** A project's page content, with the pieces before and after it. */
export async function buildProjectPayload(project: ProjectWithMedia): Promise<ProjectPayload> {
  const { prev, next } = await neighbours(project);
  return {
    project,
    prev: prev ? toCard(prev) : null,
    next: next && next.id !== prev?.id ? toCard(next) : null,
    draft: !project.published,
  };
}

/** The published project a page address points to, if it is one. */
export async function projectPayloadFor(pathname: string): Promise<ProjectPayload | null> {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length !== 3 || parts[0] !== "work") return null;
  const project = await getProjectBySlug(parts[2]);
  return project?.published ? buildProjectPayload(project) : null;
}

export interface PageMeta {
  title: string;
  description: string;
  status: number;
  type?: "website" | "profile" | "article";
  image?: string;
  imageAlt?: string;
  author?: string;
  /** Overrides the request path, e.g. a project reached through the wrong category. */
  canonicalPath?: string;
  /** schema.org graph for search engines. */
  jsonLd?: object;
  /** Plain HTML for crawlers that don't run JavaScript; React replaces it as soon as it starts. */
  body?: string;
}

const still = (m: Media | null | undefined) => (m ? m.poster || (m.kind === "image" ? m.src : "") : "");
const iso = (d: string) => (d.includes("T") ? d : `${d.replace(" ", "T")}Z`);
const html = (text: string) => paragraphs(text).map((p) => `<p>${esc(p)}</p>`).join("");
const projectList = (ps: Project[]) =>
  ps.length
    ? `<ul>${ps.map((p) => `<li><a href="${projectHref(p)}">${esc(p.title)}</a>${p.summary ? ` — ${esc(p.summary)}` : ""}</li>`).join("")}</ul>`
    : "";

function shell(inner: string, gymLabel: string, services: Services): string {
  const links: [string, string][] = [["/", "Home"], ["/work", "Work"], ...CATEGORIES.map((c): [string, string] => [`/work/${c.slug}`, disciplineName(services, c.slug)]), [GYM_PATH, gymLabel], ["/contact", "Contact"]];
  return `<div class="seo-fallback"><header><a href="/">${SITE}</a><nav>${links.map(([h, l]) => `<a href="${h}">${esc(l)}</a>`).join(" · ")}</nav></header><main>${inner}</main></div>`;
}

/* Title, description, structured data and crawler content for the first HTML response. */
export async function metaFor(pathname: string, origin: string): Promise<PageMeta> {
  const { copy, profile, about, contact, services, experience, faq } = await getContent();
  const wrap = (inner: string) => shell(inner, experience.navLabel, services);
  /** A discipline under the name it's given in the admin. */
  const named = (slug: string) => {
    const found = getCategory(slug);
    return found && { ...found, label: disciplineName(services, slug) };
  };
  const title = (page: string) => pageTitle(page, profile.name);
  const abs = (u: string) => (/^https?:\/\//.test(u) ? u : origin + u);
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  const notFound: PageMeta = { title: "Page not found", description: copy.seoDescription, status: 404 };
  if (parts[0] === "admin") return { title: `Admin — ${SITE}`, description: "", status: 200 };

  const portrait = still(await getMedia(profile.portraitId));
  const socials = contact.socials.map((s) => s.url).filter(Boolean);
  // The site shows the name Addy; search engines are told the full name too, however it's spelled, so searches for it still arrive here.
  const [givenName, ...rest] = FULL_NAME.split(" ");
  const variants = [...new Set(["Addy", SITE, FULL_NAME, "Adarsh Sah", "AadarshSah"].filter((v) => v && v !== profile.name))];
  const person = {
    "@type": "Person",
    "@id": `${origin}/#person`,
    name: profile.name,
    alternateName: variants,
    givenName,
    ...(rest.length && { familyName: rest.join(" ") }),
    url: `${origin}/`,
    mainEntityOfPage: `${origin}/`,
    jobTitle: "Videographer, Video Editor, Motion Graphics Artist & Graphic Designer",
    description: profile.intro,
    knowsAbout: CATEGORIES.map((c) => disciplineName(services, c.slug)),
    ...(portrait && { image: abs(portrait) }),
    ...(socials.length && { sameAs: socials }),
    ...(contact.email && { email: `mailto:${contact.email}` }),
    ...(profile.location && { homeLocation: { "@type": "Place", name: profile.location } }),
  };
  // The site is named after its owner (it lives at their name's domain), so searches for the name find it.
  const website = {
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    url: `${origin}/`,
    name: profile.name,
    alternateName: [SITE, FULL_NAME, new URL(origin).host.replace(/^www\./, "")],
    inLanguage: "en",
    publisher: { "@id": person["@id"] },
    about: { "@id": person["@id"] },
  };
  const graph = (...nodes: object[]) => ({ "@context": "https://schema.org", "@graph": [website, person, ...nodes] });
  const crumbs = (...items: [string, string][]) => ({
    "@type": "BreadcrumbList",
    itemListElement: [["Home", "/"], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: origin + path })),
  });
  const page = (type: string, path: string, name: string, description: string) => ({
    "@type": type,
    "@id": `${origin}${path}#page`,
    url: origin + path,
    name,
    description,
    isPartOf: { "@id": website["@id"] },
    inLanguage: "en",
  });
  const common = { author: profile.name, status: 200 };
  const itemList = (ps: Project[]) => ({
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: ps.length,
      itemListElement: ps.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.title, url: origin + projectHref(p) })),
    },
  });
  // Collaboration pieces have the gym page to themselves, so the other lists leave them out.
  const published = parts.length < 3 ? await listProjects({ publishedOnly: true }) : [];
  const projects = portfolioOnly(published);
  const gym = published.filter((p) => p.collab);

  if (parts.length === 0) {
    return {
      ...common,
      title: copy.seoTitle,
      description: copy.seoDescription,
      type: "profile",
      image: portrait || undefined,
      imageAlt: portrait ? profile.name : undefined,
      jsonLd: graph(
        { ...page("ProfilePage", "/", copy.seoTitle, copy.seoDescription), mainEntity: { "@id": person["@id"] } },
        ...(faq.items.length
          ? [
              {
                "@type": "FAQPage",
                "@id": `${origin}/#faq`,
                isPartOf: { "@id": website["@id"] },
                mainEntity: faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
              },
            ]
          : [])
      ),
      body: wrap(
        `<h1>${esc(profile.greeting)} ${esc(profile.name)}</h1><p>${esc(profile.intro)}</p><p>${esc(profile.tagline)}</p>` +
          `<h2>Selected work</h2>${projectList(projects)}<h2>${esc(gymName(experience))}</h2>${html(experience.description)}<p><a href="${GYM_PATH}">See the gym work</a></p>` +
          `<h2>${esc(about.title)}</h2>${html(about.body)}` +
          (faq.items.length ? `<h2>${esc(faq.title.replace(/\*/g, ""))}</h2>${faq.items.map((f) => `<h3>${esc(f.q)}</h3>${html(f.a)}`).join("")}` : "") +
          `<h2>Work together</h2><p><a href="/contact">Start a project</a></p>`
      ),
    };
  }

  if (parts[0] === "contact" && parts.length === 1) {
    const description = contactDescription(profile.name);
    return {
      ...common,
      title: title("Start a project"),
      description,
      jsonLd: graph(page("ContactPage", "/contact", title("Start a project"), description), crumbs(["Contact", "/contact"])),
      body: wrap(`<h1>Start a project</h1><p>${esc(description)}</p>${contact.email ? `<p><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></p>` : ""}`),
    };
  }

  if (parts[0] === "gym" && parts.length === 1) {
    const name = gymName(experience);
    const description = gymDescription(experience, profile.name);
    const services = experience.responsibilities.map((r) => `<li>${esc(r.title)}${r.text ? ` — ${esc(r.text)}` : ""}</li>`).join("");
    const highlights = experience.highlights.map((h) => `<h3>${esc(h.title)}</h3>${html(h.text)}`).join("");
    const period = gymPeriod(experience);
    return {
      ...common,
      title: title(name),
      description,
      jsonLd: graph({ ...page("CollectionPage", GYM_PATH, title(name), description), ...itemList(gym) }, crumbs([name, GYM_PATH])),
      body: wrap(
        `<h1>${esc(name)}</h1>${experience.title ? `<p>${esc(experience.title)}</p>` : ""}${period ? `<p>${esc(period)}</p>` : ""}<p>${esc(description)}</p>` +
          (services ? `<ul>${services}</ul>` : "") +
          html(experience.story) +
          highlights +
          projectList(gym)
      ),
    };
  }

  if (parts[0] !== "work") return notFound;

  if (parts.length === 1) {
    const description = workDescription(profile.name);
    return {
      ...common,
      title: title("Work"),
      description,
      jsonLd: graph({ ...page("CollectionPage", "/work", title("Work"), description), ...itemList(projects) }, crumbs(["Work", "/work"])),
      body: wrap(`<h1>Work</h1><p>${esc(description)}</p>${projectList(projects)}`),
    };
  }

  const c = named(parts[1]);
  if (!c || parts.length > 3) return notFound;

  if (parts.length === 2) {
    const d = services.disciplines.find((x) => x.slug === c.slug);
    const description = categoryDescription(c.label, profile.name, d?.description);
    const path = `/work/${c.slug}`;
    const inCategory = projects.filter((p) => p.category === c.slug);
    return {
      ...common,
      title: title(c.label),
      description,
      jsonLd: graph({ ...page("CollectionPage", path, title(c.label), description), ...itemList(inCategory) }, crumbs(["Work", "/work"], [c.label, path])),
      body: wrap(`<h1>${esc(c.label)}</h1>${d?.tagline ? `<p>${esc(d.tagline)}</p>` : ""}<p>${esc(description)}</p>${projectList(inCategory)}`),
    };
  }

  if (!isCategory(parts[1])) return notFound;
  const p = await getProjectBySlug(parts[2]);
  if (!p || !p.published) return notFound;
  const pc = named(p.category)!;
  const path = projectHref(p);
  const cover = still(p.cover);
  const image = cover && !cover.endsWith(".svg") ? cover : undefined;
  const description = projectDescription(p.title, pc.label, profile.name, p.summary);
  const facts = [["Client", p.client], ["Year", p.year], ["Role", p.role], ["Tools", p.software.join(", ")]].filter(([, v]) => v);
  const story = pc.fields.filter((f) => p.details[f.key]?.trim()).map((f) => `<h2>${esc(copy[fieldText(pc.slug, f.key)])}</h2>${html(p.details[f.key])}`).join("");
  // Each video on the page (with a thumbnail) is described, so it can show in Google's video results.
  const videos = p.media
    .filter((m) => (m.kind === "video" || m.kind === "embed") && m.poster)
    .slice(0, 10)
    .map((m, i, all) => ({
      "@type": "VideoObject",
      name: all.length > 1 ? `${p.title} (${i + 1})` : p.title,
      description: m.caption || description,
      thumbnailUrl: abs(m.poster),
      uploadDate: iso(p.createdAt),
      ...(m.duration > 0 && { duration: `PT${Math.round(m.duration)}S` }),
      ...(m.kind === "embed" ? { embedUrl: m.src } : { contentUrl: abs(m.src) }),
      ...(m.width && m.height && { width: m.width, height: m.height }),
      creator: { "@id": person["@id"] },
      isPartOf: { "@id": `${origin}${path}#work` },
    }));
  return {
    ...common,
    title: title(p.title),
    description,
    type: "article",
    image,
    imageAlt: image ? p.cover?.alt || p.title : undefined,
    canonicalPath: path,
    jsonLd: graph(
      {
        "@type": "CreativeWork",
        "@id": `${origin}${path}#work`,
        url: origin + path,
        name: p.title,
        description,
        genre: pc.label,
        creator: { "@id": person["@id"] },
        datePublished: iso(p.createdAt),
        dateModified: iso(p.updatedAt),
        ...(image && { image: abs(image) }),
        ...(p.software.length && { keywords: p.software.join(", ") }),
        ...(p.link && { sameAs: p.link }),
      },
      ...videos,
      p.collab ? crumbs([gymName(experience), GYM_PATH], [p.title, path]) : crumbs(["Work", "/work"], [pc.label, `/work/${pc.slug}`], [p.title, path])
    ),
    body: wrap(
      `<h1>${esc(p.title)}</h1><p>${esc(description)}</p>` +
        (facts.length ? `<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : "") +
        story +
        (p.collab ? `<p><a href="${GYM_PATH}">More from ${esc(gymName(experience))}</a></p>` : `<p><a href="/work/${pc.slug}">All ${esc(pc.label.toLowerCase())}</a></p>`)
    ),
  };
}
