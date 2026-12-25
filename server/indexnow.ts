import { CATEGORIES } from "@/lib/categories";
import { projectHref } from "@/lib/cards";
import { GYM_PATH } from "@/lib/gym";
import { listProjects } from "./projects";

/*
 * Tells search engines that support IndexNow (Bing, Yandex, Seznam, Naver…) about pages that changed,
 * so they don't have to find out by crawling. Google doesn't take part; it reads /sitemap.xml.
 * The key is public by design: it's served at /<key>.txt (public/) to prove the site is ours.
 */
const KEY = "041f595a1e839ddc0e1e9677685f2d49";

/** Submits the pages of projects changed within `sinceMs`. Only ever runs on the live site. */
export async function submitChangedPages(sinceMs: number): Promise<number> {
  const site = process.env.SITE_URL?.replace(/\/$/, "");
  if (!site || process.env.VERCEL_ENV !== "production") return 0;
  // A *.vercel.app address is only a stand-in until the real domain is connected: don't get it indexed.
  if (new URL(site).hostname.endsWith(".vercel.app")) return 0;
  const after = new Date(Date.now() - sinceMs).toISOString().slice(0, 19).replace("T", " ");
  const changed = (await listProjects({ publishedOnly: true })).filter((p) => p.updatedAt.replace("T", " ") > after);
  if (!changed.length) return 0;
  const lists = CATEGORIES.filter((c) => changed.some((p) => !p.collab && p.category === c.slug)).map((c) => `/work/${c.slug}`);
  if (changed.some((p) => p.collab)) lists.push(GYM_PATH);
  const urlList = ["/", "/work", ...lists, ...changed.map(projectHref)].map((path) => site + path);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key: KEY, keyLocation: `${site}/${KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`IndexNow answered ${res.status}`);
  return urlList.length;
}
