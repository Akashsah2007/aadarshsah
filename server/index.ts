import "./env";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import type { ViteDevServer } from "vite";
import { configProblems, createApp } from "./app";
import { closeDb, dbReady } from "./db";
import { runMaintenance } from "./maintenance";

/*
 * The long-running server: `npm run dev` (with Vite), `npm start`, Docker and VPS
 * installs. On Vercel, api/index.mjs serves the same app (server/app.ts) instead.
 */

declare const __PROD__: boolean | undefined;
const IS_PROD = typeof __PROD__ !== "undefined" && __PROD__;
if (IS_PROD) process.env.NODE_ENV ??= "production";
console.log(`Starting Visuals by Addy (${IS_PROD ? "production" : "development"})…`);

const root = process.cwd();
const clientDist = path.join(root, "dist", "client");
const port = Number(process.env.PORT) || 3000;

// A production site must not run on the example password or without its own secret.
const problems = configProblems(IS_PROD);
if (problems.length) {
  console.error(`\n✖ Not starting: ${problems.join("; ")}. See .env.example and README → Deploying.\n`);
  process.exit(1);
}

/*
 * The build writes .br and .gz copies of every script and stylesheet
 * (scripts/compress.mjs); browsers get the smallest one they accept.
 */
const COMPRESSIBLE: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};
function servePrecompressed(req: Request, res: Response, next: NextFunction) {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const type = COMPRESSIBLE[path.extname(req.path)];
  if (!type) return next();
  const file = path.join(clientDist, path.normalize(req.path).replace(/^([/\\])+/, ""));
  if (!file.startsWith(clientDist)) return next();
  const accepts = String(req.headers["accept-encoding"] ?? "");
  for (const [enc, ext] of [
    ["br", ".br"],
    ["gzip", ".gz"],
  ] as const) {
    if (!accepts.includes(enc) || !fs.existsSync(file + ext)) continue;
    res.set({
      "Content-Type": type,
      "Content-Encoding": enc,
      Vary: "Accept-Encoding",
      "Cache-Control": req.path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
    });
    return res.sendFile(file + ext);
  }
  next();
}

/* The display fonts the first screen is set in — preloaded so the hero doesn't reflow when they arrive. */
function fontPreloads(): string[] {
  try {
    const assets = fs.readdirSync(path.join(clientDist, "assets"));
    return [/^anton-latin-400-normal-.*\.woff2$/, /^manrope-latin-800-normal-.*\.woff2$/]
      .map((re) => assets.find((f) => re.test(f)))
      .filter(Boolean)
      .map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`);
  } catch {
    return [];
  }
}

let vite: ViteDevServer | undefined;
const server = http.createServer();
const prodTemplate = IS_PROD ? fs.readFileSync(path.join(clientDist, "index.html"), "utf8") : "";

if (!IS_PROD) {
  const { createServer } = await import("vite");
  vite = await createServer({ root, server: { middlewareMode: true, hmr: { server } }, appType: "custom" });
}

const app = createApp({
  isProd: IS_PROD,
  fontPreloads: IS_PROD ? fontPreloads() : [],
  template: async (req) =>
    IS_PROD ? prodTemplate : vite!.transformIndexHtml(req.originalUrl, fs.readFileSync(path.join(root, "index.html"), "utf8")),
  mountStatic: (a) => {
    if (vite) a.use(vite.middlewares);
    else {
      a.use(servePrecompressed);
      a.use("/assets", express.static(path.join(clientDist, "assets"), { index: false, immutable: true, maxAge: "1y" }));
      a.use(express.static(clientDist, { index: false, maxAge: "1h" }));
    }
  },
  onPageError: (err) => {
    if (err instanceof Error) vite?.ssrFixStacktrace(err);
  },
});
server.on("request", app);

// Large video uploads can take a while on slow connections, so a whole request may take hours…
server.requestTimeout = 3 * 3600_000;
// …but a connection that goes quiet for two minutes is dropped, and headers must arrive within a minute.
server.timeout = 120_000;
server.headersTimeout = 60_000;

await dbReady(); // open the database (and seed it on first run) before taking traffic

// Trash, unused uploads, daily snapshots and email retries (server/maintenance.ts).
setTimeout(runMaintenance, 30_000).unref();
setInterval(runMaintenance, 6 * 3600_000).unref();

// Stop cleanly on deploys/restarts: finish in-flight requests, then close the database.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    console.log(`${signal} received — shutting down.`);
    server.close(() => {
      void closeDb().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}

server.listen(port, () => {
  console.log(`\n  Visuals by Addy  →  http://localhost:${port}\n  Admin            →  http://localhost:${port}/admin\n`);
});
