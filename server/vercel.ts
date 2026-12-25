import type { IncomingMessage, ServerResponse } from "node:http";
import { waitUntil } from "@vercel/functions";
import { configProblems, createApp } from "./app";
import { dbReady } from "./db";
import { refreshEmbedStills } from "./maintenance";

/*
 * The site as a Vercel Function (bundled to dist/server/vercel.mjs, served by api/index.mjs).
 * Static files come from Vercel's CDN (dist/client); everything else lands here.
 * The page template and font preloads are embedded at build time (scripts/build-server.mjs).
 */

declare const __TEMPLATE__: string;
declare const __FONT_PRELOADS__: string[];

process.env.NODE_ENV ??= "production";

const app = createApp({ isProd: true, template: async () => __TEMPLATE__, fontPreloads: __FONT_PRELOADS__ });

// Migrate/seed once per cold start (skipped when the site isn't configured — the app explains why).
const ready = configProblems(true).length ? Promise.resolve() : dbReady();

let started = false;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await ready;
  } catch (err) {
    console.error("Database unavailable:", err);
    res.statusCode = 503;
    res.setHeader("Content-Type", "text/plain");
    res.end("The site's database is unavailable right now. Please try again shortly.");
    return;
  }
  if (!started) {
    started = true;
    // In the background, once per cold start: visitors never wait for it, and it does nothing when all is up to date.
    if (process.env.VERCEL_ENV === "production") waitUntil(refreshEmbedStills().catch((err) => console.warn("Thumbnails:", err)));
  }
  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
