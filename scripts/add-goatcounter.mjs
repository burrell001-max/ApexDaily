#!/usr/bin/env node
// Adds the GoatCounter visitor counter snippet to every public HTML page,
// just before </body>. New pages copied from an existing page already have it.
// Safe to run again: pages that already contain the snippet are skipped.
// Skips search-console verification files (google*.html) and files without </body>.
// Run from the repo root:  node scripts/add-goatcounter.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SNIPPET =
  '  <script data-goatcounter="https://apexdaily.goatcounter.com/count"\n' +
  '          async src="//gc.zgo.at/count.js"></script>\n';

function htmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".html"))
    .map((name) => path.join(dir, name));
}

const files = [
  ...htmlFiles(root),
  ...htmlFiles(path.join(root, "tools")),
  ...htmlFiles(path.join(root, "posts")),
].sort();

let added = 0;
let skipped = 0;

for (const file of files) {
  const name = path.basename(file);
  if (/^google[0-9a-f]+\.html$/i.test(name)) { skipped++; continue; }
  const html = fs.readFileSync(file, "utf8");
  if (html.includes("data-goatcounter")) { skipped++; continue; }
  if (!/<\/body>/i.test(html)) { skipped++; continue; }
  const updated = html.replace(/(\s*)<\/body>/i, (match, ws) => "\n" + SNIPPET + "</body>");
  if (updated === html) { skipped++; continue; }
  fs.writeFileSync(file, updated, "utf8");
  added++;
  console.log("Added: " + path.relative(root, file).replace(/\\/g, "/"));
}

console.log("GoatCounter: added to " + added + " pages, skipped " + skipped + ".");
