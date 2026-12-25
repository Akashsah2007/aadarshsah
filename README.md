# Visuals by Addy

Portfolio, project enquiries and a private studio admin for **Aadarsh Sah** — videographer, video editor, motion graphics artist and graphic designer.

> See the world through Addy's lens.

A React 19 single-page app (Vite 8, React Router 8) served by a small Express 5 API, with SQLite (Node's built-in `node:sqlite`) and plain CSS on top of Tailwind's reset. One Node process serves the site, the API and the uploads. No native add-ons, so the same code runs on Windows, macOS, Linux and Docker.

---

## Run it locally

Requires **Node.js 22.13 or newer** (Node 24 recommended).

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. `npm run dev` runs the Express server with Vite in middleware mode, so the site, API and hot reload share one port. On first start the site creates `storage/` with the database and an uploads folder, and fills it with default copy and eight **sample projects** (clearly marked in the admin) so every layout can be reviewed.

## The admin

Sign in at **/admin** with the `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `.env.local` (copy `.env.example` to start). After the first sign-in, change the password in **Admin → Settings**; the new one is stored hashed (scrypt) in the database.

| Area | What you can do |
| --- | --- |
| Home | Add a YouTube or Vimeo video by pasting its link, shortcuts, latest messages, what is still to do |
| My work | Add / edit / delete, publish or draft, feature on the home page, mark as gym work (shown on `/gym` only), reorder |
| Project media | Upload images and videos (aspect ratio and duration are read automatically, a poster frame is captured from video), or link YouTube / Vimeo. Choose the final work, add gallery stills, write alt text and captions |
| Messages | Read, mark as read / replied / archived, private notes, reply by email or WhatsApp, delete |
| Edit site → Edit on the page | The real site inside the admin, at computer, tablet or phone width. Click a text to type on it, a picture or video to swap it, a project to edit it; add, move and remove list rows; undo and redo. Nothing is live until **Save**. The page in the frame is the same code visitors run, marked up by `src/lib/edit.ts` only when it's in that frame; the draft lives in `src/admin/site-draft.ts` and saves through the same API as the forms |
| Edit site | Every section's text plus an image, video or YouTube/Vimeo link for each (hero, showreel, the four disciplines, gym, about, contact), the gym page's own story and highlights, the FAQ's questions and answers, contact details and socials, tools, headings and button labels |
| Settings | Password, email delivery status and test email, storage usage |

Sessions are random tokens stored hashed in SQLite and sent as an httpOnly, SameSite cookie. Sign-in is rate-limited. Every `/api/admin` request and every upload re-checks the session on the server; requests that change data must come from the site's own origin and be sent as JSON, which blocks cross-site form attacks.

## Enquiry emails

Every enquiry is saved and shown in the admin. To also receive it by email, add one of these to your environment:

**Gmail (or any SMTP).** Turn on 2-Step Verification, create an App Password at https://myaccount.google.com/apppasswords, then set:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
MAIL_TO=you@gmail.com
```

**Resend.** Set `RESEND_API_KEY`, `MAIL_FROM` and `MAIL_TO`.

Use **Admin → Settings → Send a test email** to confirm it works. The reply-to address of each notification is the client's email, so you can answer straight from your inbox.

Spam protection: hidden honeypot field, a signed timestamp that rejects instant (bot) submissions and expired forms, per-IP rate limits, server-side validation of every field, and a cap on links in the description.

## Media and aspect ratios

- Nothing is cropped or forced into one shape. Each piece is shown in a frame sized by its own width ÷ height, with `object-fit: contain`.
- Width and height are read in the browser at upload time and stored with the file. If they're ever missing, the site detects them from the file when it loads.
- Lists use a justified "contact sheet" (equal-height rows, widths follow each ratio); phones get a two-column masonry. Project pages cap the work at 62–70% of the viewport height, so it's prominent without taking over the screen.
- Uploaded files are served by `/media/<file>` with byte-range support, which Safari needs to play video.
- For video that plays everywhere, export **MP4 (H.264 + AAC)**. Long films are best hosted on YouTube or Vimeo and linked.

## Deploying

The site needs a Node.js server and a **persistent folder** for `storage/` (database + uploads). Anything that offers that works.

**Any VPS or home server (Windows, macOS, Linux):**

```bash
npm ci
```

```bash
npm run build
```

```bash
npm start
```

`npm run build` puts the React app in `dist/client` (with Brotli/gzip copies of every script and stylesheet) and bundles the server into `dist/server/index.mjs`; `npm start` runs it. `GET /healthz` reports whether the site and database are up, and the server shuts down cleanly on `SIGTERM`.

Production checklist: set `SESSION_SECRET` (signs forms, encrypts the saved email password) and `SITE_URL` (canonical links and sitemap). If a reverse proxy sits in front — Caddy, Nginx, Cloudflare Tunnel, most hosting platforms — also set `TRUST_PROXY=1`, otherwise every visitor shares the proxy's address and rate limits apply to everyone at once (the server logs a warning when it detects this).

Backups: **Admin → Settings → Download backup** gives one `.tar.gz` with a consistent copy of the database and all uploads (a `RESTORE.txt` inside explains how to put it back). Deleted projects and enquiries stay in a trash for 30 days, so "Undo" works and mistakes can be recovered.

Set the environment variables from `.env.example` (at least `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `SITE_URL`) and put it behind HTTPS (Caddy, Nginx, Cloudflare Tunnel…). Back up the `storage/` folder.

**Docker** (Railway, Render, Fly.io, a NAS…):

```bash
docker build -t visuals-by-addy .
```

```bash
docker run -p 3000:3000 -v addy-data:/data --env-file .env.local visuals-by-addy
```

The image stores everything in `/data`; mount a volume there.

### Vercel

Vercel has no lasting disk, so there the database lives in **Turso** and uploads in **Vercel Blob**. `vercel.json` already sets the build, the function (`api/index.mjs` runs the same Express app as `server/app.ts`) and a daily maintenance cron.

1. Import the project in Vercel (or run `npx vercel` from this folder). Leave the framework as "Other". `vercel.json` sets the build.
2. **Storage → Create → Blob**, connected to the project. This sets `BLOB_READ_WRITE_TOKEN`.
3. **Storage → Marketplace → Turso**, connected to the project. This sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
4. **Settings → Environment Variables:** set `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET` (any long random string) and `SITE_URL`.
5. Redeploy. The first request creates the tables and the sample projects. Then sign in at `/admin`.

Notes:
- Uploads go straight from the browser to Blob, so large videos never pass through the function.
- With `CLOUDINARY_URL` set, videos go to Cloudinary instead. Photos do too whenever Vercel has blocked the Blob store (the free plan blocks it once its limits are passed), so uploading keeps working. Photos over 10 MB or 25 megapixels are scaled down in the browser first.
- Public pages are kept on Vercel's CDN (`server/cdn.ts`). Every change made in the admin drops those copies, so edits show at once.
- The daily cron tells search engines that support IndexNow about changed projects. For Google, submit `/sitemap.xml` once in Search Console.
- Turso keeps its own point-in-time backups. The admin's backup download holds the data as JSON plus a list of the media URLs.
- With none of these variables set, everything runs locally exactly as before: a SQLite file plus the uploads folder.

## Project structure

```
index.html             page shell; the server fills in the title/meta and the site's content
src/                   the React app
  main.tsx, router.tsx entry point and routes
  pages/site/          home, /work, /work/:category, /work/:category/:slug, /contact, 404
  pages/admin/         sign-in, dashboard, projects, enquiries, site content, settings
  site/EditLayer.tsx   clicking and typing on the page, inside the visual editor
  site/                public layout and the shared site data
  admin/actions.ts     admin form actions (call the JSON API)
  components/          site chrome, sections, media frames, admin UI, SVG motifs
  lib/                 shared types, categories, formatting, API client, upload inspection
  styles/              globals.css, site.css (public), admin.css
server/                the Express API
  index.ts             security headers, CSRF check, API, /media, robots/sitemap, serves the app
  public-api.ts        site data, project pages, enquiry form
  admin-api.ts         everything behind sign-in
  media-routes.ts      streamed uploads and range requests for /media
  db, auth, security, mail, content, projects, media, enquiries, seed
scripts/               dev runner and server bundler
public/samples/        artwork for the sample projects (safe to delete once they're removed)
storage/               created at runtime — database and uploads (git-ignored)
```

Checks: `npm run typecheck` and `npm run lint`.
