#!/usr/bin/env node
/* Extract translatable English text from ApexDaily HTML pages.
 *
 * Usage:
 *   node scripts/i18n-extract.mjs                 # summary for all pages
 *   node scripts/i18n-extract.mjs posts/new.html  # list strings for one page
 *   node scripts/i18n-extract.mjs --write         # update i18n/pages/source/ and i18n/common-source.json
 *
 * Each source file maps an English text key to its English HTML (or plain text).
 * A translator copies the keys into i18n/pages/<lang>/<id>.json and replaces the
 * values. Missing keys fall back to English in the browser.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  I18N_DIR, PAGES_DIR, SITE_ROOT, listTranslatablePages, extractPage, extractInlineScriptStrings, cleanText
} from "./i18n-lib.mjs";
import { existsSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.filter((a) => !a.startsWith("--"));

if (only.length) {
  for (const file of only) {
    const page = extractPage(file);
    const keys = Object.keys(page.values);
    console.log(`# ${page.id}: ${keys.length} strings`);
    for (const key of keys) {
      const value = page.values[key];
      console.log(value === key ? JSON.stringify(key) : JSON.stringify(key) + "  =>  " + JSON.stringify(value));
    }
    if (page.conflicts.length) console.log(`# conflicting duplicate keys: ${page.conflicts.length}`);
  }
  process.exit(0);
}

const pages = listTranslatablePages().map(extractPage);
const usage = new Map();
for (const page of pages) {
  for (const key of Object.keys(page.values)) usage.set(key, (usage.get(key) || 0) + 1);
}
const common = {};
const pageOwn = new Map();
let totalPageKeys = 0;
for (const page of pages) {
  const own = {};
  for (const [key, value] of Object.entries(page.values)) {
    if ((usage.get(key) || 0) >= 3) {
      if (!(key in common)) common[key] = value;
      else if (common[key] !== value) own[key] = value; // differing HTML stays on the page
    } else {
      own[key] = value;
    }
  }
  pageOwn.set(page.id, own);
  totalPageKeys += Object.keys(own).length;
}

// Add post metadata so homepage cards and related lists can be translated too.
const commonPosts = {};
for (const slug of listPostFields()) {
  const { title, excerpt, category, readTime, tags } = slug;
  for (const value of [title, excerpt, category, readTime, ...tags, ...tags.map((t) => "#" + t)]) {
    const key = cleanText(value);
    if (key && !(key in common) && !(key in commonPosts)) commonPosts[key] = key;
  }
}
for (const key of Object.keys(commonPosts)) {
  if (!(key in common)) common[key] = key;
}
// Shared script messages (header aria-labels, errors, empty states).
const scriptFile = join(SITE_ROOT, "script.js");
if (existsSync(scriptFile)) {
  const scriptHtml = "<script>" + readFileSync(scriptFile, "utf8") + "</script>";
  for (const key of extractInlineScriptStrings(scriptHtml)) {
    if (!(key in common)) common[key] = key;
  }
}

const commonSorted = {};
for (const key of Object.keys(common).sort()) commonSorted[key] = common[key];

console.log(`Pages: ${pages.length}`);
console.log(`Common strings: ${Object.keys(commonSorted).length}`);
console.log(`Page-specific strings: ${totalPageKeys}`);
const conflicts = pages.filter((p) => p.conflicts.length);
if (conflicts.length) {
  console.log(`Pages with same-text/different-markup keys: ${conflicts.map((p) => p.id + "(" + p.conflicts.length + ")").join(", ")}`);
}

if (write) {
  const sourceDir = join(PAGES_DIR, "source");
  mkdirSync(sourceDir, { recursive: true });
  for (const [id, values] of pageOwn) {
    const file = join(sourceDir, `${id}.json`);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, JSON.stringify(values, null, 2) + "\n", "utf8");
  }
  writeFileSync(join(I18N_DIR, "common-source.json"), JSON.stringify(commonSorted, null, 2) + "\n", "utf8");
  console.log("Wrote i18n/pages/source/<id>.json and i18n/common-source.json");
}

function listPostFields() {
  const file = join(SITE_ROOT, "posts.json");
  if (!existsSync(file)) return [];
  const posts = JSON.parse(readFileSync(file, "utf8"));
  return posts.map((p) => ({
    title: p.title || "",
    excerpt: p.excerpt || "",
    category: p.category || "",
    readTime: p.readTime || "",
    tags: Array.isArray(p.tags) ? p.tags : []
  }));
}
