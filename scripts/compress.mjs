// Part of `npm run build`: writes Brotli (.br) and gzip (.gz) copies of the
// client's scripts, styles and SVGs so the server can send them pre-compressed.
import fs from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const root = path.resolve("dist/client");
const EXTS = new Set([".js", ".css", ".svg", ".webmanifest"]);
let before = 0;
let after = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (EXTS.has(path.extname(file))) {
      const data = fs.readFileSync(file);
      if (data.length < 1024) continue;
      const br = brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
      fs.writeFileSync(`${file}.br`, br);
      fs.writeFileSync(`${file}.gz`, gzipSync(data, { level: 9 }));
      before += data.length;
      after += br.length;
    }
  }
}

walk(root);
console.log(`  compressed ${(before / 1024).toFixed(0)} kB of assets → ${(after / 1024).toFixed(0)} kB (brotli)`);
