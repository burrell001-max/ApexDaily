// Verify that every menu language has a complete dictionary and that
// protected markup, links and numbers survived translation.
// Run from the site folder: node scripts/i18n-check.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  I18N_DIR, PAGES_DIR, SITE_ROOT, TRANSLATED_LANGS,
  listHtmlFiles, listTranslatablePages, loadJson, pageId
} from "./i18n-lib.mjs";

const failures = [];
const warnings = [];

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function tagsIn(value) {
  return (String(value).match(/<[^>]+>/g) || []).map((tag) => tag.replace(/\s+/g, " "));
}

function hrefsIn(value) {
  return [...String(value).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
}

function numbersIn(value) {
  const plain = String(value).replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
  return (plain.match(/\d+(?:[.,]\d+)*/g) || []).sort();
}

function brandCount(value) {
  return (String(value).match(/ApexDaily/g) || []).length;
}

function placeholdersIn(value) {
  return (String(value).match(/\{[A-Za-z0-9_]+\}/g) || []).map((p) => p.slice(1, -1)).sort();
}

function verifyPlaceholders(where, source, target) {
  const src = placeholdersIn(source), dst = placeholdersIn(target);
  if (src.join("|") !== dst.join("|")) {
    failures.push(`${where}: placeholders changed (${src.join(", ") || "none"} -> ${dst.join(", ") || "none"})`);
  }
}

function verifyValue(where, source, target) {
  if (!nonEmpty(target)) {
    failures.push(`${where}: empty translation`);
    return;
  }
  verifyPlaceholders(where, source, target);
  const srcTags = tagsIn(source), dstTags = tagsIn(target);
  if (srcTags.join("|") !== dstTags.join("|")) {
    failures.push(`${where}: HTML tags changed`);
    return;
  }
  if (hrefsIn(source).join("|") !== hrefsIn(target).join("|")) {
    failures.push(`${where}: link target changed`);
  }
  if (numbersIn(source).join("|") !== numbersIn(target).join("|")) {
    warnings.push(`${where}: numbers differ (${numbersIn(source).join(",")} -> ${numbersIn(target).join(",")})`);
  }
  if (brandCount(target) < brandCount(source)) {
    warnings.push(`${where}: ApexDaily name missing in translation`);
  }
}

const en = loadJson(join(I18N_DIR, "en.json"), {});
const common = loadJson(join(I18N_DIR, "common-source.json"), {});
const pages = listTranslatablePages();
const requested = process.argv.slice(2).filter((a) => TRANSLATED_LANGS.includes(a));
const targets = requested.length ? requested : TRANSLATED_LANGS;

for (const lang of targets) {
  const sharedFile = join(I18N_DIR, `${lang}.json`);
  if (!existsSync(sharedFile)) {
    failures.push(`${lang}: missing i18n/${lang}.json`);
    continue;
  }
  const shared = loadJson(sharedFile, {});
  for (const key of Object.keys(en)) {
    if (!nonEmpty(shared[key])) {
      failures.push(`${lang}: missing shared key "${key}"`);
      continue;
    }
    if (!(key in common)) verifyPlaceholders(`${lang}:${key}`, en[key], shared[key]);
  }
  for (const key of Object.keys(common)) {
    if (!nonEmpty(shared[key])) {
      failures.push(`${lang}: missing common string "${key.slice(0, 80)}"`);
      continue;
    }
    verifyValue(`${lang}:common:${key.slice(0, 40)}`, common[key], shared[key]);
  }
  let pageCount = 0;
  for (const rel of pages) {
    const id = pageId(rel);
    const sourceFile = join(PAGES_DIR, "source", `${id}.json`);
    const targetFile = join(PAGES_DIR, lang, `${id}.json`);
    if (!existsSync(sourceFile)) {
      failures.push(`${lang}: missing source list for ${id}`);
      continue;
    }
    if (!existsSync(targetFile)) {
      failures.push(`${lang}: missing page dictionary ${id}`);
      continue;
    }
    pageCount += 1;
    const src = loadJson(sourceFile, {});
    const dst = loadJson(targetFile, {});
    for (const key of Object.keys(src)) {
      if (!(key in dst)) {
        failures.push(`${lang}:${id}: missing string "${key.slice(0, 80)}"`);
        continue;
      }
      verifyValue(`${lang}:${id}:${key.slice(0, 40)}`, src[key], dst[key]);
    }
  }
  console.log(`${lang}: ${Object.keys(shared).length} shared keys, ${pageCount}/${pages.length} pages`);
}

// GoatCounter must load exactly once on every public HTML page.
for (const rel of listHtmlFiles()) {
  const file = join(SITE_ROOT, rel);
  if (rel === "google5f62a93b2eadaffd.html") continue; // Google Search Console proof file
  const html = readFileSync(file, "utf8");
  const count = (html.match(/data-goatcounter="https:\/\/apexdaily\.goatcounter\.com\/count"/g) || []).length;
  if (count !== 1) failures.push(`GoatCounter count on ${rel}: ${count}`);
}

// Every generated language folder must match the current page list.
for (const lang of targets) {
  const dir = join(PAGES_DIR, lang);
  if (!existsSync(dir)) continue;
  const ids = new Set(pages.map((p) => `${pageId(p)}.json`));
  const walk = (folder, prefix = "") => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(folder, entry.name), `${prefix}${entry.name}/`);
      else if (!ids.has(`${prefix}${entry.name}`)) warnings.push(`${lang}: extra page file ${prefix}${entry.name}`);
    }
  };
  walk(dir);
}

for (const warning of warnings.slice(0, 30)) console.log(`WARN ${warning}`);
if (warnings.length > 30) console.log(`... ${warnings.length - 30} more warnings`);
for (const failure of failures.slice(0, 50)) console.log(`FAIL ${failure}`);
if (failures.length > 50) console.log(`... ${failures.length - 50} more failures`);
console.log(`\nResult: ${failures.length} failures, ${warnings.length} warnings.`);
process.exit(failures.length ? 1 : 0);
