import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { CATEGORIES } from "@/lib/categories";
import { GYM_PATH } from "@/lib/gym";
import { projectHref } from "@/lib/cards";
import { stillSrcSet } from "@/lib/format";
import { adminApi } from "./admin-api";
import { isAdmin } from "./auth";
import { publicCache, purgeAfter } from "./cdn";
import { get } from "./db";
import { runMaintenance } from "./maintenance";
import { handleUpload, serveMedia } from "./media-routes";
import { listProjects } from "./projects";
import { publicApi } from "./public-api";
import type { SitePayload } from "@/lib/payloads";
import { buildSitePayload, esc, metaFor, projectPayloadFor, type PageMeta } from "./site";
import { MAX_UPLOAD_BYTES, storageUsage, UPLOAD_TYPES, photoStore, uploadPlan } from "./storage";

/*
 * The whole site as one Express app:
 *   /api/*        JSON API (public + admin)
 *   /media/*      uploaded images and video when they're stored on disk (with byte ranges)
 *   everything else → the React app's page, with per-page meta and the site's content inlined
 * server/index.ts runs it as a long-lived server (dev, Docker, VPS); api/index.mjs runs it on Vercel.
 */

export interface AppOptions {
  isProd: boolean;
  /** The page template (index.html) for this request. */
  template: (req: Request) => Promise<string>;
  /** <link rel=preload> tags for the display fonts. */
  fontPreloads?: string[];
  /** Mount static files / the Vite dev middleware before the page handler. */
  mountStatic?: (app: Express) => void;
  onPageError?: (err: unknown) => void;
}

/** Problems that make a production site unsafe to run (checked on every start). */
export function configProblems(isProd: boolean): string[] {
  if (!isProd) return [];
  return [
    // SESSION_SECRET is recommended, not required: without it the site generates its own secret and keeps it
    // in the database (server/db.ts → appSecret), and the dashboard checklist suggests setting one.
    !process.env.ADMIN_PASSWORD && "ADMIN_PASSWORD is not set",
    process.env.ADMIN_PASSWORD === "choose-a-long-password" && "ADMIN_PASSWORD is still the example value",
    // Vercel functions have no lasting disk: the database must live in Turso. (Uploads find their own place, see storage.ts.)
    process.env.VERCEL && !process.env.TURSO_DATABASE_URL && "TURSO_DATABASE_URL is not set (add Turso from the Vercel Marketplace)",
      ].filter((x): x is string => !!x);
}

const inlineScripts = (html: string) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

/*
 * Content-Security-Policy for pages (production only — Vite's dev client injects inline scripts).
 * The page's own inline scripts are allowed by their hash rather than a per-request nonce, so a
 * page can be cached. Only scripts this server wrote are passed in, never ones found in content.
 */
function contentSecurityPolicy(scripts: string[]): string {
  const hashes = scripts.map((s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`).join(" ");
  // Uploads live in Vercel Blob and/or Cloudinary.
  const media = "https://*.public.blob.vercel-storage.com https://res.cloudinary.com";
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://i.ytimg.com https://i.vimeocdn.com ${media}`,
    // A video can also be added by linking to its file on any website.
    "media-src 'self' blob: https:",
    "font-src 'self' data:",
    // 'self': the admin's visual editor shows the site in a frame.
    "frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com",
    // Uploads from the admin go straight to the cloud storage.
    `connect-src 'self' https://vercel.com https://blob.vercel-storage.com https://api.cloudinary.com ${media}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function baseUrl(req: Request): string {
  return (process.env.SITE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
}

const HEX = /^#[0-9a-f]{6}$/i;
/** The admin's two theme colours, as a tiny inline override (harmless if either is still the default). */
function themeStyleTag(theme: { teal: string; accent: string }): string {
  const vars = [
    HEX.test(theme.teal) && `--brand-base:${theme.teal}`,
    HEX.test(theme.accent) && `--accent-base:${theme.accent}`,
  ].filter(Boolean);
  return vars.length ? `<style>:root{${vars.join(";")}}</style>` : "";
}

/* JSON inside <script> must never contain "</script>". */
const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export function createApp(opts: AppOptions): Express {
  const { isProd } = opts;
  const app = express();
  app.disable("x-powered-by");

  // Behind a reverse proxy (Caddy, Nginx, Cloudflare Tunnel…) set TRUST_PROXY=1 so req.ip and
  // req.secure come from its headers. Vercel is always a proxy. Otherwise X-Forwarded-For is ignored.
  const trustProxy = process.env.VERCEL ? "true" : process.env.TRUST_PROXY?.trim();
  if (trustProxy && trustProxy !== "false") {
    app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === "true" ? true : trustProxy);
  }

  // A production site never runs half-configured: say what's missing instead.
  const problems = configProblems(isProd);
  if (problems.length) {
    console.error(`✖ Site not configured: ${problems.join("; ")}. See .env.example and README → Deploying.`);
    app.use((_req, res) => {
      res.status(503).type("text/plain").send(`This site isn't configured yet: ${problems.join("; ")}.`);
    });
    return app;
  }

  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "SAMEORIGIN",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
    if (isProd && req.secure) res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    if (req.path.startsWith("/admin") || req.path.startsWith("/api/admin")) res.set("X-Robots-Tag", "noindex, nofollow");
    next();
  });

  // One official address: on the live deployment, any other host (e.g. the *.vercel.app one) permanently
  // redirects to SITE_URL so search engines index a single copy. Vercel's own cron calls are left alone.
  const primary = process.env.SITE_URL ? new URL(process.env.SITE_URL) : null;
  if (primary && process.env.VERCEL_ENV === "production") {
    app.use((req, res, next) => {
      if (req.get("host") === primary.host || req.path.startsWith("/api/cron")) return next();
      res.redirect(308, `${primary.origin}${req.originalUrl}`);
    });
  }

  // A proxy in front of the site without TRUST_PROXY makes every visitor look like one address.
  let warnedProxy = false;
  app.use((req, _res, next) => {
    if (!warnedProxy && !app.get("trust proxy") && req.headers["x-forwarded-for"]) {
      warnedProxy = true;
      console.warn("⚠ Requests arrive through a proxy, but TRUST_PROXY isn't set — rate limits will treat all visitors as one. See README → Deploying.");
    }
    next();
  });

  // A short activity log of everything that changes content (never bodies or passwords).
  app.use("/api/admin", (req, res, next) => {
    if (req.method === "GET") return next();
    purgeAfter(req, res);
    const started = Date.now();
    res.on("finish", () => {
      if (req.path === "/login" && res.statusCode === 200) console.log(`[admin] signed in from ${req.ip}`);
      else if (req.path !== "/login") console.log(`[admin] ${req.method} ${req.path} → ${res.statusCode} (${Date.now() - started} ms)`);
    });
    next();
  });

  app.get("/healthz", async (req, res) => {
    try {
      await get("SELECT 1");
      // With ?uploads, also where a new photo would be stored.
      const photos = "uploads" in req.query ? { photos: await photoStore(), videos: (await uploadPlan()).videosTo } : {};
      res.set("Cache-Control", "no-store").json({ ok: true, ...photos });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  /* ---------- CSRF defence for anything that changes data ---------- */

  app.use("/api", (req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD") return next();
    if (!sameOrigin(req)) {
      res.status(403).json({ error: "Bad origin" });
      return;
    }
    // Cross-site forms can't send JSON without a preflight, so mutations must be JSON (disk uploads excepted).
    if (req.path !== "/admin/upload" && !req.is("application/json")) {
      res.status(415).json({ error: "Expected JSON" });
      return;
    }
    next();
  });

  /* ---------- Uploads ---------- */

  // Disk storage: the file body is streamed to this server.
  app.put("/api/admin/upload", handleUpload);

  // Vercel Blob: the browser asks for a short-lived token here, then uploads directly to Blob storage.
  app.post("/api/admin/blob-upload", express.json({ limit: "64kb" }), async (req, res) => {
    const { handleUpload: handleBlobUpload } = await import("@vercel/blob/client");
    try {
      const json = await handleBlobUpload({
        body: req.body,
        request: req,
        onBeforeGenerateToken: async (pathname) => {
          if (!(await isAdmin(req))) throw new Error("Not signed in");
          if (!/^media\/[a-z0-9]+\.(jpg|png|webp|gif|avif|mp4|webm|mov)$/.test(pathname)) throw new Error("Unexpected file name");
          const { used, cap } = await storageUsage();
          if (cap - used < 1024 * 1024) throw new Error("Storage is full");
          return {
            allowedContentTypes: Object.keys(UPLOAD_TYPES),
            // The upload token itself can't carry more than what's left, so the cap holds even if the editor's own check is skipped.
            maximumSizeInBytes: Math.min(MAX_UPLOAD_BYTES, cap - used),
            addRandomSuffix: true,
          };
        },
        // The editor records the file itself once the upload finishes (see /api/admin/projects/:id/media).
        onUploadCompleted: async () => {},
      });
      res.json(json);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Upload refused" });
    }
  });

  /* ---------- API ---------- */

  app.use("/api", express.json({ limit: "1mb" }));

  // Vercel Cron calls this daily (see vercel.json); a long-running server uses its own timer instead.
  app.get("/api/cron/maintenance", async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    await runMaintenance();
    res.json({ ok: true });
  });

  app.use("/api", publicApi);
  app.use("/api/admin", adminApi);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  app.get("/media/:name", serveMedia);

  /* ---------- Robots & sitemap ---------- */

  app.get("/robots.txt", (req, res) => {
    publicCache(res);
    // Crawlers that run the app may read the public content it loads; everything else under /api stays out.
    res.type("text/plain").send(`User-agent: *\nAllow: /\nAllow: /api/projects/\nAllow: /api/site\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
  });

  app.get("/sitemap.xml", async (req, res) => {
    const base = baseUrl(req);
    const projects = await listProjects({ publishedOnly: true });
    const newest = (ps: typeof projects) => ps.map((p) => p.updatedAt.slice(0, 10)).sort().at(-1);
    const latest = newest(projects);
    const lastmod = (d?: string) => (d ? `<lastmod>${d}</lastmod>` : "");
    const image = (src: string) => (src ? `<image:image><image:loc>${esc(/^https?:\/\//.test(src) ? src : base + src)}</image:loc></image:image>` : "");
    const cover = (p: (typeof projects)[number]) => p.cover?.poster || (p.cover?.kind === "image" ? p.cover.src : "");
    const abs = (u: string) => (/^https?:\/\//.test(u) ? u : base + u);
    // Video projects get a video entry, so the work can appear in Google's video results.
    const video = (p: (typeof projects)[number]) => {
      const m = p.cover;
      if (!m || (m.kind !== "video" && m.kind !== "embed") || !m.poster) return "";
      const where = m.kind === "embed" ? `<video:player_loc>${esc(m.src)}</video:player_loc>` : `<video:content_loc>${esc(abs(m.src))}</video:content_loc>`;
      const duration = m.duration > 0 ? `<video:duration>${Math.round(m.duration)}</video:duration>` : "";
      return `<video:video><video:thumbnail_loc>${esc(abs(m.poster))}</video:thumbnail_loc><video:title>${esc(p.title)}</video:title><video:description>${esc((p.summary || p.title).slice(0, 2000))}</video:description>${where}${duration}<video:publication_date>${p.createdAt.replace(" ", "T")}${p.createdAt.includes("T") ? "" : "Z"}</video:publication_date></video:video>`;
    };
    const urls = [
      `<url><loc>${base}/</loc>${lastmod(latest)}<priority>1.0</priority></url>`,
      `<url><loc>${base}/work</loc>${lastmod(latest)}</url>`,
      // Each list's date is its own newest piece: search engines ignore dates that change on every page at once.
      ...CATEGORIES.map((c) => `<url><loc>${base}/work/${c.slug}</loc>${lastmod(newest(projects.filter((p) => p.category === c.slug && !p.collab)))}</url>`),
      `<url><loc>${base}${GYM_PATH}</loc>${lastmod(newest(projects.filter((p) => p.collab)))}</url>`,
      `<url><loc>${base}/contact</loc></url>`,
      ...projects.map((p) => `<url><loc>${base}${esc(projectHref(p))}</loc>${lastmod(p.updatedAt.slice(0, 10))}${image(cover(p))}${video(p)}</url>`),
    ];
    publicCache(res);
    res
      .type("application/xml")
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">${urls.join("")}</urlset>`
      );
  });

  /* ---------- The React app ---------- */

  opts.mountStatic?.(app);

  function headTags(meta: PageMeta, req: Request, payload: SitePayload | null): string {
    const base = baseUrl(req);
    const theme = payload?.content.theme;
    const image = meta.image ? (/^https?:\/\//.test(meta.image) ? meta.image : base + meta.image) : `${base}/share.png`;
    const imageAlt = meta.image ? (meta.imageAlt ?? meta.title) : "Visuals by Addy";
    const isAdminPath = req.path.startsWith("/admin");
    const tags = [
      `<title>${esc(meta.title)}</title>`,
      `<meta name="description" content="${esc(meta.description)}" />`,
      ...(meta.author ? [`<meta name="author" content="${esc(meta.author)}" />`] : []),
      `<meta property="og:type" content="${meta.type ?? "website"}" />`,
      `<meta property="og:site_name" content="Visuals by Addy" />`,
      `<meta property="og:locale" content="en_US" />`,
      `<meta property="og:title" content="${esc(meta.title)}" />`,
      `<meta property="og:description" content="${esc(meta.description)}" />`,
      `<meta property="og:image" content="${esc(image)}" />`,
      ...(meta.image ? [] : [`<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`]),
      `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(meta.title)}" />`,
      `<meta name="twitter:description" content="${esc(meta.description)}" />`,
      `<meta name="twitter:image" content="${esc(image)}" />`,
      `<meta name="twitter:image:alt" content="${esc(imageAlt)}" />`,
      ...(opts.fontPreloads ?? []),
    ];
    if (payload) {
      // Open the connection to the media host while the page is still arriving.
      const media = [...Object.values(payload.slots), ...payload.projects.map((p) => p.cover)].flatMap((m) => (m && "src" in m ? [m.poster || m.src] : []));
      const origins = [...new Set(media.filter((u) => /^https:\/\//.test(u)).map((u) => new URL(u).origin))].slice(0, 2);
      for (const o of origins) tags.push(`<link rel="preconnect" href="${esc(o)}" />`);
      // The hero photo is the largest thing on the first screen: fetch it first, the same file the page will pick.
      const hero = payload.slots.hero;
      if (req.path === "/" && hero?.kind === "image") {
        const still = hero.poster || hero.src;
        const srcset = stillSrcSet(hero);
        const set = srcset ? ` imagesrcset="${esc(srcset)}" imagesizes="(max-width: 45rem) 90vw, 50vw"` : "";
        tags.push(`<link rel="preload" as="image" href="${esc(still)}"${set} fetchpriority="high" />`);
      }
    }
    if (meta.status === 200 && !isAdminPath) {
      const path = meta.canonicalPath ?? (req.path === "/" ? "/" : req.path.replace(/\/+$/, ""));
      tags.push(
        `<link rel="canonical" href="${esc(base + path)}" />`,
        `<meta property="og:url" content="${esc(base + path)}" />`,
        `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`
      );
    } else {
      tags.push(`<meta name="robots" content="noindex, ${isAdminPath ? "nofollow" : "follow"}" />`);
    }
    // A data block, not a script: it never runs, so the nonce-based CSP doesn't apply to it.
    if (meta.jsonLd) tags.push(`<script type="application/ld+json">${safeJson(meta.jsonLd)}</script>`);
    // The admin keeps the site's original colours regardless of the owner's theme pick, for a stable interface.
    if (theme) tags.push(themeStyleTag(theme));
    return tags.join("\n    ");
  }

  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    try {
      const template = await opts.template(req);
      const isAdminPath = req.path.startsWith("/admin");
      // The public site's content travels inside the page (with the project, on a project's page),
      // so the first screen needs no extra request.
      const [meta, site, project] = await Promise.all([
        metaFor(req.path, baseUrl(req)),
        isAdminPath ? null : buildSitePayload(),
        isAdminPath ? null : projectPayloadFor(req.path),
      ]);
      const payload = site && project ? { ...site, project } : site;
      const bootScript = payload ? `window.__BOOT__=${safeJson(payload)}` : "";
      const boot = bootScript ? `<script>${bootScript}</script>` : "";
      // Function replacers: the content is the owner's text, where "$&" or "$'" would otherwise be special.
      const html = template
        .replace("<!--app-head-->", () => headTags(meta, req, payload))
        .replace("<!--app-boot-->", () => boot)
        .replace('<div id="root"></div>', () => `<div id="root">${meta.body ?? ""}</div>`);
      if (isProd) res.set("Content-Security-Policy", contentSecurityPolicy([...inlineScripts(template), bootScript].filter(Boolean)));
      res.status(meta.status).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      if (meta.status === 200 && !isAdminPath) publicCache(res);
      // Vercel's CDN compresses each copy for the browser asking (with Brotli where it can).
      if (process.env.VERCEL) return void res.send(html);
      res.vary("Accept-Encoding");
      // The page carries the site's content, so it's worth compressing (gzip is fast enough per request).
      if (String(req.headers["accept-encoding"] ?? "").includes("gzip")) {
        res.set("Content-Encoding", "gzip").send(gzipSync(html, { level: 6 }));
      } else res.send(html);
    } catch (err) {
      opts.onPageError?.(err);
      next(err);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    // Client mistakes (e.g. malformed JSON, body too large) keep their 4xx status.
    const status = (err as { status?: number; statusCode?: number })?.status ?? (err as { statusCode?: number })?.statusCode;
    if (status && status >= 400 && status < 500) {
      if (!res.headersSent) res.status(status).json({ error: status === 413 ? "That request is too large." : "Bad request." });
      return;
    }
    console.error(err);
    if (res.headersSent) return;
    res.status(500).json({ error: "The site had a problem doing that. Try again in a moment." });
  });

  return app;
}
