// Bundles the Express server (and the shared code it uses):
//   dist/server/index.mjs   the long-running server (npm start, Docker, VPS)
//   dist/server/vercel.mjs  the Vercel Function (served by api/index.mjs)
// npm packages stay external and are loaded from node_modules at runtime.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { build } from "esbuild";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const common = {
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  external: [...Object.keys(pkg.dependencies ?? {}), "vite"],
  tsconfig: "tsconfig.json",
  sourcemap: true,
  logLevel: "info",
};

await build({ ...common, entryPoints: ["server/index.ts"], outfile: "dist/server/index.mjs", define: { __PROD__: "true" } });

// The Vercel bundle carries the page template, so the CDN never serves the bare index.html for a route.
const template = readFileSync("dist/client/index.html", "utf8");
const assets = readdirSync("dist/client/assets");
const fontPreloads = [/^anton-latin-400-normal-.*\.woff2$/, /^manrope-latin-800-normal-.*\.woff2$/]
  .map((re) => assets.find((f) => re.test(f)))
  .filter(Boolean)
  .map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`);

await build({
  ...common,
  entryPoints: ["server/vercel.ts"],
  outfile: "dist/server/vercel.mjs",
  define: { __TEMPLATE__: JSON.stringify(template), __FONT_PRELOADS__: JSON.stringify(fontPreloads) },
});

// On Vercel, every page must go through the function (it adds the meta and the site's content).
if (process.env.VERCEL) rmSync("dist/client/index.html", { force: true });
