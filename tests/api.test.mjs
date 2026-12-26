/*
 * API integration tests: boots the production server (`npm run build` first)
 * against a throwaway data folder and checks the security-critical paths.
 * Run with `npm test`.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = "test-only-password-1234";
let server;
let dataDir;

const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Starts the built server on a data folder and waits until it answers. */
async function boot(port, dir, extra = {}) {
  const child = spawn(process.execPath, ["dist/server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dir,
      ADMIN_USERNAME: "tester",
      ADMIN_PASSWORD: PASSWORD,
      SESSION_SECRET: "test-secret-0123456789abcdef0123456789abcdef",
      COOKIE_SECURE: "false",
      SMTP_HOST: "",
      RESEND_API_KEY: "",
      // Never the live database or file storage, whatever this machine has configured.
      TURSO_DATABASE_URL: "",
      TURSO_AUTH_TOKEN: "",
      BLOB_READ_WRITE_TOKEN: "",
      BLOB_STORE_ID: "",
      CLOUDINARY_URL: "",
      USE_REMOTE_STORAGE: "",
      VERCEL: "",
      ...extra,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/api/site`)).ok) return child;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("Server did not start — run `npm run build` first.");
}

/** Stops it and waits until it lets go of the database (Windows locks open files). */
async function stop(child) {
  if (child && child.exitCode === null) await new Promise((r) => (child.once("exit", r), child.kill()));
}
const removeDir = (dir) => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

before(async () => {
  dataDir = mkdtempSync(path.join(tmpdir(), "vba-test-"));
  server = await boot(PORT, dataDir);
});

after(async () => {
  await stop(server);
  removeDir(dataDir);
});

async function signIn() {
  const res = await fetch(`${BASE}/api/admin/login`, json({ username: "tester", password: PASSWORD }));
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
}

describe("public site", () => {
  test("pages carry their own title, status and security headers", async () => {
    const home = await fetch(`${BASE}/`);
    assert.equal(home.status, 200);
    const csp = home.headers.get("content-security-policy");
    assert.equal(home.headers.get("x-content-type-options"), "nosniff");
    const html = await home.text();
    assert.match(html, /<script>window\.__BOOT__=/);
    // Every inline script on the page is allowed by its own hash, and nothing else inline is.
    const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
    assert.equal(inline.length, 2);
    assert.equal(csp.match(/script-src ([^;]+)/)[1], ["'self'", ...inline].join(" "));
    assert.equal((await fetch(`${BASE}/definitely-missing`)).status, 404);
  });

  test("a project's page carries its own content, and crawlers may load it", async () => {
    const site = await (await fetch(`${BASE}/api/site`)).json();
    const card = site.projects.find((p) => !p.collab);
    const page = await fetch(BASE + card.href);
    const html = await page.text();
    const boot = JSON.parse(html.match(/window\.__BOOT__=(.*?)<\/script>/s)[1]);
    assert.equal(boot.project.project.slug, card.slug);
    assert.equal(boot.project.draft, false);
    assert.equal(JSON.parse((await (await fetch(`${BASE}/`)).text()).match(/window\.__BOOT__=(.*?)<\/script>/s)[1]).project, undefined);
    assert.match(await (await fetch(`${BASE}/robots.txt`)).text(), /Allow: \/api\/projects\//);
    const map = await (await fetch(`${BASE}/sitemap.xml`)).text();
    assert.ok(map.includes(card.href) && map.includes("/contact</loc></url>"));
  });

  test("enquiries need a valid, aged form token and real fields", async () => {
    const { token } = await (await fetch(`${BASE}/api/form-token`)).json();
    const body = { _t: token, website: "", name: "Test", email: "t@example.com", service: "videography", description: "A short film for a brand launch next month." };
    const tooFast = await fetch(`${BASE}/api/enquiries`, json(body));
    assert.equal(tooFast.status, 400);
    const forged = await fetch(`${BASE}/api/enquiries`, json({ ...body, _t: "abc.def" }));
    assert.equal(forged.status, 400);
    await new Promise((r) => setTimeout(r, 2700));
    const invalid = await fetch(`${BASE}/api/enquiries`, json({ ...body, email: "nope" }));
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).errors.email);
    const ok = await fetch(`${BASE}/api/enquiries`, json(body));
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).status, "success");
  });

  test("uploaded file names can't escape the uploads folder", async () => {
    assert.equal((await fetch(`${BASE}/media/..%2F..%2Fvisuals.db`)).status, 404);
    assert.equal((await fetch(`${BASE}/media/nope.jpg`)).status, 404);
  });
});

describe("admin API", () => {
  test("everything behind sign-in answers 401 without a session", async () => {
    for (const p of ["/api/admin/me", "/api/admin/projects", "/api/admin/enquiries", "/api/admin/site", "/api/admin/backup"]) {
      assert.equal((await fetch(`${BASE}${p}`)).status, 401, p);
    }
    const upload = await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png" }, body: "x" });
    assert.equal(upload.status, 401);
  });

  test("cross-site and non-JSON writes are refused", async () => {
    const cookie = await signIn();
    const crossSite = await fetch(`${BASE}/api/admin/projects`, {
      ...json({ title: "x", category: "videography" }),
      headers: { "Content-Type": "application/json", Origin: "https://evil.example", Cookie: cookie },
    });
    assert.equal(crossSite.status, 403);
    const form = await fetch(`${BASE}/api/admin/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie },
      body: "title=x",
    });
    assert.equal(form.status, 415);
  });

  test("new projects start as drafts and can't go live without media", async () => {
    const cookie = await signIn();
    const headers = { "Content-Type": "application/json", Cookie: cookie };
    const created = await (await fetch(`${BASE}/api/admin/projects`, { method: "POST", headers, body: JSON.stringify({ title: "Draft test", category: "videography", published: "on" }) })).json();
    const project = await (await fetch(`${BASE}/api/admin/projects/${created.id}`, { headers })).json();
    assert.equal(project.published, false);
    const publish = await fetch(`${BASE}/api/admin/projects/${created.id}/flag`, { method: "POST", headers, body: JSON.stringify({ flag: "published", value: true }) });
    assert.equal(publish.status, 400);
    const missing = await fetch(`${BASE}/api/admin/projects/999999`, { method: "DELETE", headers, body: "{}" });
    assert.equal(missing.status, 404);
  });

  test("uploads must really be the type they claim", async () => {
    const cookie = await signIn();
    const fake = await fetch(`${BASE}/api/admin/upload`, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg", Cookie: cookie },
      body: "<html><script>alert(1)</script></html>",
    });
    assert.equal(fake.status, 415);
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe0dc4c0a50000000049454e44ae426082", "hex");
    const real = await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png", Cookie: cookie }, body: png });
    assert.equal(real.status, 200);
    assert.match((await real.json()).url, /^\/media\/[a-z0-9]+-[a-f0-9]{12}\.png$/);
  });
});

describe("content, media and housekeeping", () => {
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe0dc4c0a50000000049454e44ae426082", "hex");
  let cookie;
  let headers;
  before(async () => {
    cookie = await signIn();
    headers = { "Content-Type": "application/json", Cookie: cookie };
  });
  const call = (method, p, body) => fetch(`${BASE}${p}`, { method, headers, body: body === undefined ? (method === "GET" ? undefined : "{}") : JSON.stringify(body) });

  test("health check and pre-compressed assets", async () => {
    assert.deepEqual(await (await fetch(`${BASE}/healthz`)).json(), { ok: true });
    const html = await (await fetch(`${BASE}/`)).text();
    const script = html.match(/src="(\/assets\/[^"]+\.js)"/)[1];
    const res = await fetch(`${BASE}${script}`, { headers: { "Accept-Encoding": "br" } });
    assert.equal(res.headers.get("content-encoding"), "br");
  });

  test("deleting the final work promotes the next file; deleting the last one makes the project a draft", async () => {
    const { id } = await (await call("POST", "/api/admin/projects", { title: "Media test", category: "graphic-design" })).json();
    const upload = async () =>
      (await (await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png", Cookie: cookie }, body: png })).json()).url;
    for (const slot of ["primary", "gallery"]) {
      const res = await call("POST", `/api/admin/projects/${id}/media`, { src: await upload(), width: 1, height: 1, slot, kind: "video", mime: "text/html" });
      assert.equal(res.status, 200);
    }
    let project = await (await call("GET", `/api/admin/projects/${id}`)).json();
    // Kind and type come from the stored file, not from what the request claimed.
    assert.ok(project.media.every((m) => m.kind === "image" && m.mime === "image/png"));
    assert.equal((await call("POST", `/api/admin/projects/${id}/flag`, { flag: "published", value: true })).status, 200);
    const [primary, gallery] = project.media;
    await call("DELETE", `/api/admin/media/${primary.id}`);
    project = await (await call("GET", `/api/admin/projects/${id}`)).json();
    assert.equal(project.media[0].id, gallery.id);
    assert.equal(project.media[0].slot, "primary");
    const last = await (await call("DELETE", `/api/admin/media/${gallery.id}`)).json();
    assert.equal(last.unpublished, true);
    project = await (await call("GET", `/api/admin/projects/${id}`)).json();
    assert.equal(project.published, false);
  });

  test("deleted projects go to the trash and can be restored", async () => {
    const { id } = await (await call("POST", "/api/admin/projects", { title: "Trash test", category: "videography" })).json();
    assert.equal((await call("DELETE", `/api/admin/projects/${id}`)).status, 200);
    assert.equal((await call("GET", `/api/admin/projects/${id}`)).status, 404);
    assert.equal((await call("POST", `/api/admin/projects/${id}/restore`)).status, 200);
    assert.equal((await call("GET", `/api/admin/projects/${id}`)).status, 200);
  });

  test("project order is saved as a whole and can't be undone by an old editor", async () => {
    const before = await (await call("GET", "/api/admin/projects")).json();
    const reversed = before.map((p) => p.id).reverse();
    assert.equal((await call("POST", "/api/admin/projects/order", { ids: reversed })).status, 200);
    const target = before[0];
    await call("PUT", `/api/admin/projects/${target.id}`, { title: target.title, category: target.category, sortOrder: "-999" });
    const after = await (await call("GET", "/api/admin/projects")).json();
    assert.deepEqual(after.map((p) => p.id), reversed);
  });

  test("content is validated", async () => {
    const res = await call("PUT", "/api/admin/content/contact", { email: "not an email" });
    assert.equal(res.status, 400);
    const ok = await call("PUT", "/api/admin/content/contact", { email: "hello@example.com", social_instagram: "instagram.com/addy" });
    assert.equal(ok.status, 200);
    const site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.content.contact.socials.find((s) => s.platform === "instagram").url, "https://instagram.com/addy");
  });

  test("a pasted video link goes live in one step, once", async () => {
    // The title is given, so this passes with or without YouTube being reachable.
    const add = (body) => call("POST", "/api/admin/videos", body);
    const video = { url: "https://www.youtube.com/shorts/aaaaaaaaaaa", title: "Pasted short", category: "video-editing", gym: false };
    const { id, href } = await (await add(video)).json();
    assert.equal((await fetch(BASE + href)).status, 200);
    const site = await (await fetch(`${BASE}/api/site`)).json();
    const card = site.projects.find((p) => p.id === id);
    assert.equal(card.cover.src, "https://www.youtube-nocookie.com/embed/aaaaaaaaaaa");
    assert.ok(card.cover.height > card.cover.width, "a Short is vertical");

    assert.equal((await add({ ...video, url: "https://youtu.be/aaaaaaaaaaa" })).status, 409, "the same video by another link");
    assert.equal((await add({ ...video, url: "https://example.com/video" })).status, 400);
    assert.equal((await add({ ...video, url: "https://youtu.be/bbbbbbbbbbb", category: "nope" })).status, 400);
    assert.equal((await fetch(`${BASE}/api/admin/link?url=${encodeURIComponent(video.url)}`)).status, 401);
    const info = await (await call("GET", `/api/admin/link?url=${encodeURIComponent(video.url)}`)).json();
    assert.equal(info.existing.id, id);
    assert.equal((await call("DELETE", `/api/admin/projects/${id}`)).status, 200);
  });

  test("a link to a video file can be used; links into private networks can't", async () => {
    const url = "https://93.184.216.34/clips/reel.mp4";
    const { id } = await (await call("POST", "/api/admin/projects", { title: "Linked file", category: "videography" })).json();
    assert.equal((await call("POST", `/api/admin/projects/${id}/embed`, { url, width: 1080, height: 1920, duration: 12.5 })).status, 200);
    const [m] = (await (await call("GET", `/api/admin/projects/${id}`)).json()).media;
    assert.deepEqual([m.kind, m.src, m.mime, m.width, m.height, m.duration], ["video", url, "video/mp4", 1080, 1920, 12.5]);
    assert.match((await fetch(`${BASE}/`)).headers.get("content-security-policy"), /media-src 'self' blob: https:/);
    const inside = ["http://127.0.0.1/a.png", "https://localhost/a.png", "https://169.254.169.254/latest/a.png", "https://10.0.0.5/a.mp4", "https://192.168.1.1/a.mp4", "https://[::1]/a.png", "https://[::ffff:127.0.0.1]/a.mp4", "https://93.184.216.34:8443/a.png", "ftp://example.com/a.png", "not a link"];
    for (const bad of inside) {
      const res = await call("GET", `/api/admin/link?url=${encodeURIComponent(bad)}`);
      assert.equal(res.status, 400, bad);
      assert.ok((await res.json()).error, bad);
      assert.equal((await call("POST", `/api/admin/projects/${id}/embed`, { url: bad })).status, 400, bad);
    }
    assert.equal((await call("DELETE", `/api/admin/projects/${id}`)).status, 200);
  });

  test("the visual editor starts from exactly what visitors get", async () => {
    const live = await (await fetch(`${BASE}/api/site`)).json();
    const editor = await (await call("GET", "/api/admin/site")).json();
    assert.deepEqual(editor.site, live);
    assert.ok("discipline:video-editing" in editor.slots && "profile" in editor.slots);
    const { href, id } = live.projects[0];
    const open = await (await call("GET", `/api/admin/site?page=${encodeURIComponent(href)}`)).json();
    assert.equal(open.site.project.project.id, id);
    // The editor shows the site in a frame of its own; nobody else may.
    const csp = (await fetch(`${BASE}/`)).headers.get("content-security-policy");
    assert.match(csp, /frame-src 'self' /);
    assert.match(csp, /frame-ancestors 'self'/);
  });

  test("every word on the site can be changed, and emptied to bring back the original", async () => {
    const wording = async () => (await (await fetch(`${BASE}/api/site`)).json()).content.copy;
    const before = await wording();
    assert.equal((await call("PUT", "/api/admin/content/copy", { navCta: "Work with me", "field_video-editing_pacing": "Rhythm", unknown: "x" })).status, 200);
    assert.deepEqual(await wording(), { ...before, navCta: "Work with me", "field_video-editing_pacing": "Rhythm" });
    await call("PUT", "/api/admin/content/copy", { navCta: "", "field_video-editing_pacing": "" });
    assert.deepEqual(await wording(), before);
  });

  test("social handles, the collaboration's accounts and the proof-of-work letter", async () => {
    // A bare @handle becomes the profile's link; full links pass through.
    assert.equal((await call("PUT", "/api/admin/content/contact", { email: "", social_instagram: "@addy.visuals", social_youtube: "https://youtube.com/@addy" })).status, 200);
    let site = await (await fetch(`${BASE}/api/site`)).json();
    const socials = site.content.contact.socials;
    assert.equal(socials.find((s) => s.platform === "instagram").url, "https://www.instagram.com/addy.visuals");
    assert.equal(socials.find((s) => s.platform === "youtube").url, "https://youtube.com/@addy");

    // The gym's own accounts and the letter caption are saved with the experience section.
    const exp = { title: "13 months", description: "d", months: 13, organisation: "Gym", responsibilities: "[]", gym_social_instagram: "@gym.page", letterCaption: "From the owner" };
    assert.equal((await call("PUT", "/api/admin/content/experience", exp)).status, 200);
    const bad = await call("PUT", "/api/admin/content/experience", { ...exp, gym_social_youtube: "http://" });
    assert.equal(bad.status, 400);
    site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.content.experience.socials[0].url, "https://www.instagram.com/gym.page");
    assert.equal(site.content.experience.letterCaption, "From the owner");

    // The letter is an uploadable slot of its own, shown in the page payload.
    assert.equal(site.slots.letter, null);
    const up = await (await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png", Cookie: cookie }, body: png })).json();
    assert.equal((await call("POST", "/api/admin/sections/letter/media", { src: up.url, width: 1, height: 1, alt: "Letter" })).status, 200);
    site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.slots.letter.src, up.url);

    // So is the certificate, and saving the text keeps both pictures.
    assert.equal(site.slots.certificate, null);
    const scan = await (await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png", Cookie: cookie }, body: png })).json();
    assert.equal((await call("POST", "/api/admin/sections/certificate/media", { src: scan.url, width: 1, height: 1 })).status, 200);
    assert.equal((await call("PUT", "/api/admin/content/experience", { ...exp, certificateCaption: "Awarded 2026" })).status, 200);
    site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.slots.certificate.src, scan.url);
    assert.equal(site.slots.letter.src, up.url);
    assert.equal(site.content.experience.certificateCaption, "Awarded 2026");
  });

  test("questions and answers are editable, validated, and reach the page and its search data", async () => {
    const q = "Do you travel </script> for shoots?";
    const a = "Yes.\n\nTell me where.";
    const save = (items, extra = {}) => call("PUT", "/api/admin/content/faq", { label: "FAQ", title: "Ask *me*", lede: "", items: JSON.stringify(items), ...extra });
    assert.equal((await save([{ q, a }, { q: "", a: "" }])).status, 200);
    let site = await (await fetch(`${BASE}/api/site`)).json();
    assert.deepEqual(site.content.faq.items, [{ q, a }]);

    const home = await (await fetch(BASE)).text();
    const ld = JSON.parse(home.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
    const page = ld["@graph"].find((n) => n["@type"] === "FAQPage");
    assert.equal(page.mainEntity[0].name, q);
    assert.equal(page.mainEntity[0].acceptedAnswer.text, a);

    // A half-filled row is refused by name, and nothing is lost.
    const bad = await save([{ q: "No answer yet", a: "" }]);
    assert.equal(bad.status, 400);
    assert.match((await bad.json()).message, /No answer yet/);
    assert.equal((await save(Array.from({ length: 31 }, (_, i) => ({ q: `Q${i}`, a: "A" })))).status, 400);
    site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.content.faq.items.length, 1);

    // Thirty long answers are more than any single-field limit, and must all survive.
    const long = Array.from({ length: 30 }, (_, i) => ({ q: `Question ${i}`, a: "x".repeat(2000) }));
    assert.equal((await save(long)).status, 200);
    site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.content.faq.items.length, 30);

    // No questions: no section and no search data.
    assert.equal((await save([])).status, 200);
    assert.ok(!(await (await fetch(BASE)).text()).includes("FAQPage"));
  });

  test("the gym has a page of its own, with its own text and only its own projects", async () => {
    const exp = {
      title: "13 months",
      description: "Filming at the gym.",
      months: 13,
      organisation: "Iron Hall",
      responsibilities: JSON.stringify([{ title: "Filming", text: "" }]),
      navLabel: "Iron",
      workTitle: "Made at *Iron Hall*",
      story: "How it began.",
      highlights: JSON.stringify([{ title: "Open day", text: "Covered live." }]),
    };
    assert.equal((await call("PUT", "/api/admin/content/experience", exp)).status, 200);
    const { experience } = (await (await fetch(`${BASE}/api/site`)).json()).content;
    assert.equal(experience.story, "How it began.");
    assert.deepEqual(experience.highlights, [{ title: "Open day", text: "Covered live." }]);

    // Move one published project to the gym page and back.
    const p = (await (await call("GET", "/api/admin/projects")).json()).find((x) => x.published && !x.collab && x.media?.length !== 0);
    const flag = (collab) => call("POST", `/api/admin/projects/${p.id}/flag`, { flag: "collab", value: collab });
    assert.equal((await flag(true)).status, 200);
    const href = `/work/${p.category}/${p.slug}`;
    const res = await fetch(`${BASE}/gym`);
    assert.equal(res.status, 200);
    const gym = await res.text();
    assert.match(gym, /<title>Iron Hall/);
    assert.ok(gym.includes("How it began.") && gym.includes("Open day") && gym.includes(`href="${href}"`));
    // The site data on every page names all projects, so look at the readable page only.
    const readable = async (path) => (await (await fetch(BASE + path)).text()).match(/<div id="root">([\s\S]*?)<script/)[1];
    assert.ok(!(await readable("/work")).includes(href));
    assert.match(await readable(href), /href="\/gym"/);
    assert.match(await (await fetch(`${BASE}/sitemap.xml`)).text(), /\/gym<\/loc>/);
    assert.equal((await fetch(`${BASE}/gym/other`)).status, 404);
    assert.equal((await flag(false)).status, 200);
    assert.ok((await readable("/work")).includes(href));
  });

  test("content saves keep history and can be reverted (keeping current media)", async () => {
    await call("PUT", "/api/admin/content/about", { greeting: "Hello", title: "First title", body: "One." });
    await call("PUT", "/api/admin/content/about", { greeting: "Hello", title: "Second title", body: "Two." });
    const { items } = await (await call("GET", "/api/admin/content/about/history")).json();
    assert.ok(items.length >= 1);
    assert.equal((await call("POST", "/api/admin/content/about/revert", { id: items[0].id })).status, 200);
    const site = await (await fetch(`${BASE}/api/site`)).json();
    assert.equal(site.content.about.title, "First title");
    assert.equal((await call("POST", "/api/admin/content/about/revert", { id: 999999 })).status, 404);
  });
  test("deleted media can be restored, and a restored final work leads again", async () => {
    const { id } = await (await call("POST", "/api/admin/projects", { title: "Undo media", category: "videography" })).json();
    const upload = async () =>
      (await (await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png", Cookie: cookie }, body: png })).json()).url;
    await call("POST", `/api/admin/projects/${id}/media`, { src: await upload(), width: 1, height: 1, slot: "primary" });
    await call("POST", `/api/admin/projects/${id}/media`, { src: await upload(), width: 1, height: 1 });
    const [primary] = (await (await call("GET", `/api/admin/projects/${id}`)).json()).media;
    assert.equal((await (await call("DELETE", `/api/admin/media/${primary.id}`)).json()).promoted, true);
    assert.equal((await call("POST", `/api/admin/media/${primary.id}/restore`)).status, 200);
    const media = (await (await call("GET", `/api/admin/projects/${id}`)).json()).media;
    assert.equal(media.length, 2);
    assert.equal(media.find((m) => m.slot === "primary").id, primary.id);
  });

  test("the trash lists deleted projects; samples are removed to it and can be restored", async () => {
    const { removed, ids } = await (await call("DELETE", "/api/admin/samples")).json();
    assert.ok(removed > 0 && ids.length === removed);
    const trash = await (await call("GET", "/api/admin/projects?trash=1")).json();
    assert.ok(ids.every((sid) => trash.some((p) => p.id === sid)));
    assert.equal((await (await call("POST", "/api/admin/projects/restore", { ids })).json()).changed, ids.length);
    assert.equal((await (await call("GET", "/api/admin/projects?trash=1")).json()).filter((p) => ids.includes(p.id)).length, 0);
  });

  test("reading an enquiry doesn't change it; bad content fields come back by name", async () => {
    const { items } = await (await call("GET", "/api/admin/enquiries")).json();
    const e = items[0];
    await call("PATCH", `/api/admin/enquiries/${e.id}`, { status: "new" });
    assert.equal((await (await call("GET", `/api/admin/enquiries/${e.id}`)).json()).status, "new");
    const bad = await (await call("PUT", "/api/admin/content/contact", { email: "x", social_youtube: "http://" })).json();
    assert.ok(bad.errors.email);
  });
  test("section media can be replaced and undone; deleted files aren't served publicly", async () => {
    const upload = async () =>
      (await (await fetch(`${BASE}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": "image/png", Cookie: cookie }, body: png })).json()).url;
    const first = await upload();
    await call("POST", "/api/admin/sections/about/media", { src: first, width: 1, height: 1 });
    const replaced = await (await call("POST", "/api/admin/sections/about/media", { src: await upload(), width: 1, height: 1 })).json();
    assert.ok(replaced.previous);
    assert.equal((await fetch(`${BASE}${first}`)).status, 404); // replaced → hidden from the public
    assert.equal((await call("POST", "/api/admin/sections/about/restore", { id: replaced.previous })).status, 200);
    assert.equal((await fetch(`${BASE}${first}`)).status, 200);
  });

  test("devices list shows this session", async () => {
    const { items } = await (await call("GET", "/api/admin/sessions")).json();
    assert.ok(items.some((s) => s.current));
  });
  test("bulk enquiry actions, with undo for deletes", async () => {
    const { items } = await (await call("GET", "/api/admin/enquiries")).json();
    assert.ok(items.length > 0, "the public-site test should have created an enquiry");
    const ids = items.map((e) => e.id);
    assert.equal((await (await call("POST", "/api/admin/enquiries/bulk", { ids, status: "replied" })).json()).changed, ids.length);
    assert.equal((await (await call("POST", "/api/admin/enquiries/bulk", { ids, delete: true })).json()).changed, ids.length);
    assert.equal((await (await call("GET", "/api/admin/enquiries")).json()).items.length, 0);
    assert.equal((await (await call("POST", "/api/admin/enquiries/restore", { ids })).json()).changed, ids.length);
    assert.equal((await (await call("GET", "/api/admin/enquiries")).json()).items.length, ids.length);
  });

  test("backup is a gzip'd tar with the database and a restore note", async () => {
    const res = await call("GET", "/api/admin/backup");
    assert.equal(res.status, 200);
    const tar = gunzipSync(Buffer.from(await res.arrayBuffer()));
    const names = [];
    for (let off = 0; off + 512 <= tar.length; ) {
      const name = tar.subarray(off, off + 100).toString("utf8").replace(/\0.*$/s, "");
      if (!name) break;
      const size = parseInt(tar.subarray(off + 124, off + 136).toString("utf8").replace(/\0.*$/s, "").trim(), 8);
      names.push(name);
      if (name.endsWith("visuals.db")) assert.equal(tar.subarray(off + 512, off + 528).toString("latin1"), "SQLite format 3\0");
      off += 512 + Math.ceil(size / 512) * 512;
    }
    assert.ok(names.includes("visuals-by-addy-backup/RESTORE.txt"));
    assert.ok(names.includes("visuals-by-addy-backup/visuals.db"));
  });
});

describe("earlier gym work", () => {
  test("is added once to the site that has this gym's projects, and never comes back after a delete", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "vba-gym-"));
    const port = PORT + 100;
    const gym = async () => (await (await fetch(`http://127.0.0.1:${port}/api/site`)).json()).projects.filter((p) => p.collab);
    const inDb = (sql) => {
      const db = new DatabaseSync(path.join(dir, "visuals.db"));
      db.exec(sql);
      db.close();
    };
    let child;
    try {
      child = await boot(port, dir);
      const fresh = (await gym()).length;
      await stop(child);
      inDb("INSERT INTO projects (slug, category, title, client, collab) VALUES ('real-gym-video', 'videography', 'Real gym video', 'Freedom Fitness Janakpurdham', 1)");

      child = await boot(port, dir);
      const added = await gym();
      assert.equal(added.length, fresh + 1 + 11);
      for (const p of added.filter((x) => x.cover?.src.startsWith("/freedom-fitness/"))) {
        for (const url of [p.cover.src, p.cover.thumb]) assert.match((await fetch(`http://127.0.0.1:${port}${url}`)).headers.get("content-type"), /image\/webp/);
      }
      const { slots } = await (await fetch(`http://127.0.0.1:${port}/api/site`)).json();
      assert.equal(slots.experience.src, "/freedom-fitness/logo.webp");
      assert.equal(slots.hero.src, "/profile.webp");
      // The showreel is a file of the site itself, and can be started part-way (Safari needs ranges).
      assert.equal(slots.showreel.src, "/stills/showreel.mp4");
      assert.equal((await fetch(`http://127.0.0.1:${port}${slots.showreel.src}`, { headers: { Range: "bytes=0-99" } })).status, 206);
      const all = (await (await fetch(`http://127.0.0.1:${port}/api/site`)).json()).projects;
      assert.equal(all.find((p) => p.slug === "wedding-reel").collab, false);
      await stop(child);
      inDb("DELETE FROM projects WHERE slug = 'gym-birthday-post'");

      child = await boot(port, dir);
      assert.equal((await gym()).length, added.length - 1);
    } finally {
      await stop(child);
      removeDir(dir);
    }
  });
});

describe("a host without a disk (as on Vercel)", () => {
  const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe0dc4c0a50000000049454e44ae426082", "hex");

  test("photos are stored, shown on the site, and refused clearly when too large", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "vba-nodisk-"));
    const port = PORT + 200;
    const at = `http://127.0.0.1:${port}`;
    const child = await boot(port, dir, { UPLOADS_IN_DATABASE: "1" });
    try {
      const Cookie = (await fetch(`${at}/api/admin/login`, json({ username: "tester", password: PASSWORD }))).headers.get("set-cookie").split(";")[0];
      const put = (type, body) => fetch(`${at}/api/admin/upload`, { method: "PUT", headers: { "Content-Type": type, Cookie }, body });
      const { url } = await (await put("image/png", PNG)).json();
      assert.equal(existsSync(path.join(dir, "uploads", path.basename(url))), false, "nothing is written to the disk");
      assert.equal((await fetch(at + url)).status, 404, "not public until it's used");

      const used = await fetch(`${at}/api/admin/sections/profile/media`, { ...json({ src: url, width: 1, height: 1 }), headers: { "Content-Type": "application/json", Cookie } });
      assert.equal(used.status, 200, await used.clone().text());
      const shown = await fetch(at + url);
      assert.equal(shown.headers.get("content-type"), "image/png");
      assert.deepEqual(Buffer.from(await shown.arrayBuffer()), PNG);
      const part = await fetch(at + url, { headers: { Range: "bytes=0-7" } });
      assert.equal(part.status, 206);
      assert.deepEqual(Buffer.from(await part.arrayBuffer()), PNG.subarray(0, 8));

      const plan = await (await fetch(`${at}/api/admin/storage`, { headers: { Cookie } })).json();
      assert.equal(plan.uploadTo, "server");
      assert.equal(plan.maxPhoto, 4_000_000);
      assert.equal(plan.used, PNG.length);
      const big = await put("image/png", Buffer.concat([PNG, Buffer.alloc(4_100_000)]));
      assert.equal(big.status, 413);
      assert.match((await big.json()).error, /too large/);
      assert.equal((await put("image/jpeg", "<html></html>")).status, 415);
      assert.equal((await (await fetch(`${at}/healthz?uploads`)).json()).photos, "database");
    } finally {
      await stop(child);
      removeDir(dir);
    }
  });

  test("the old full name becomes Addy once, and stays in the history", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "vba-name-"));
    const port = PORT + 300;
    const site = async () => (await (await fetch(`http://127.0.0.1:${port}/api/site`)).json()).content;
    let child = await boot(port, dir);
    try {
      assert.equal((await site()).profile.name, "Addy");
      assert.match((await site()).copy.seoTitle, /^Addy \(Aadarsh Sah\) —/);
      await stop(child);
      const db = new DatabaseSync(path.join(dir, "visuals.db"));
      const put = (key, value) => db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, JSON.stringify(value));
      put("profile", { name: "Aadarsh Sah", intro: "My own words" });
      put("copy", { seoTitle: "Aadarsh Sah — Films" });
      db.exec("UPDATE meta SET value = '7' WHERE key = 'schema_version'");
      db.close();
      child = await boot(port, dir);
      const after = await site();
      assert.equal(after.profile.name, "Addy");
      assert.equal(after.profile.intro, "My own words");
      assert.equal(after.copy.seoTitle, "Addy (Aadarsh Sah) — Films");
      const kept = new DatabaseSync(path.join(dir, "visuals.db"));
      assert.equal(kept.prepare("SELECT COUNT(*) AS n FROM settings_history WHERE value LIKE '%\"Aadarsh Sah%'").get().n, 2);
      kept.close();
    } finally {
      await stop(child);
      removeDir(dir);
    }
  });
});

/* Last: it deliberately trips this IP's sign-in limit. */
describe("sign-in limits", () => {
  test("wrong passwords fail; spoofed X-Forwarded-For doesn't reset the limit", async () => {
    let last;
    for (let i = 0; i < 7; i++) {
      last = await fetch(`${BASE}/api/admin/login`, {
        ...json({ username: "nobody", password: "wrong" }),
        headers: { "Content-Type": "application/json", "X-Forwarded-For": `10.0.0.${i}` },
      });
    }
    assert.equal(last.status, 429);
  });
});
