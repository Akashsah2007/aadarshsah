import type { Request, Response } from "express";
import { dangerouslyDeleteByTag, waitUntil } from "@vercel/functions";

/*
 * Public pages are the same for every visitor, so on Vercel its CDN keeps a copy close to them
 * instead of asking the function (and the database) each time. Every change made in the admin
 * drops those copies at once; the short lifetime is only a safety net if that ever fails.
 * Elsewhere browsers revalidate with an ETag, and nothing is kept.
 */
const TAG = "site";

export function publicCache(res: Response) {
  res.set("Cache-Control", "public, max-age=0, must-revalidate");
  if (process.env.VERCEL) res.set({ "Vercel-CDN-Cache-Control": "max-age=60, stale-while-revalidate=86400", "Vercel-Cache-Tag": TAG });
}

/** An uploaded file never changes, so the CDN keeps it until something in the admin does. */
export function publicFileCache(res: Response) {
  if (process.env.VERCEL) res.set({ "Vercel-CDN-Cache-Control": "max-age=31536000", "Vercel-Cache-Tag": TAG });
}

export async function purgePublicCache() {
  await dangerouslyDeleteByTag(TAG).catch((err) => console.warn("Couldn't refresh the CDN copies:", err));
}

/** Admin calls that never change what visitors see. */
const PRIVATE = /^\/(login|logout|enquiries|sessions|password|mail-config|test-email|cloudinary-upload|blob-upload|upload)(\/|$)/;

/** Once this admin request has succeeded, the public pages are rebuilt from the new content. */
export function purgeAfter(req: Request, res: Response) {
  if (!process.env.VERCEL || PRIVATE.test(req.path)) return;
  // Registered up front, so the function stays alive until the copies are gone.
  waitUntil(
    new Promise<void>((resolve) => {
      res.once("close", () => (res.statusCode < 400 ? void purgePublicCache().finally(resolve) : resolve()));
    })
  );
}
