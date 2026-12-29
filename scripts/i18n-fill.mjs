#!/usr/bin/env node
/* Fill automatic translations for one or more menu languages.
 *
 * Usage:
 *   node scripts/i18n-fill.mjs pt          # one language
 *   node scripts/i18n-fill.mjs es fr pt    # several languages
 *
 * It reads the English source lists from i18n/common-source.json and
 * i18n/pages/source/<id>.json, translates the missing strings with the free
 * public Google Translate web endpoint (no API key, no payment), then writes:
 *   i18n/<lang>.json
 *   i18n/pages/<lang>/<id>.json
 *
 * HTML tags, numbers, links, code spans and product names are replaced by
 * {{n}} tokens before the request and restored after it. If any token comes
 * back missing, the string is retried once and otherwise left in English.
 * A local cache in i18n/.cache/<lang>.json lets a stop and restart continue
 * where it left off. Delete the cache file before a full re-translation.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  I18N_DIR, PAGES_DIR, SITE_ROOT, TRANSLATED_LANGS, decodeEntities, escapeHtml, cleanText, loadJson, listTranslatablePages, extractPage
} from "./i18n-lib.mjs";

const requested = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const langs = requested.length ? requested : TRANSLATED_LANGS;
for (const lang of langs) {
  if (!TRANSLATED_LANGS.includes(lang)) {
    console.error(`Unknown language: ${lang}. Use one of: ${TRANSLATED_LANGS.join(", ")}`);
    process.exit(1);
  }
}

const COMMON = loadJson(join(I18N_DIR, "common-source.json"), {});
const PAGE_SOURCES = {};
for (const rel of listSourceFiles(join(PAGES_DIR, "source"))) {
  PAGE_SOURCES[rel] = loadJson(join(PAGES_DIR, "source", rel + ".json"), {});
}
const EN = loadJson(join(I18N_DIR, "en.json"), {});

function listSourceFiles(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listSourceFiles(full, prefix + entry + "/"));
    else if (entry.endsWith(".json")) out.push(prefix + entry.slice(0, -5));
  }
  return out.sort();
}

/* Multi-word products and unique names stay exact. Everyday platform names
 * (Google, Facebook, GitHub) translate cleanly on their own and keeping them
 * out of the token list avoids missing spaces around links. */
const NAME_RE = /\b(?:ApexDaily(?:\s+Blog|\s+Editors)?|apexdaily\.work|GoatCounter|Google AdSense|Google Gemini|Google Tag Manager|Google Analytics|Cloudflare(?:\s+Workers|\s+D1)?|Turnstile|Resend|Facebook Page Auto Post|GitHub Discussions|YouTube Shorts|Shorts Maker|Adsterra)\b/gi;
const TOKEN_RE = /\{\{\d+\}\}/;

function token(tokens, value) {
  tokens.push(value);
  return "{{" + (tokens.length - 1) + "}}";
}

function protectText(text, tokens) {
  // Product names, links, e-mails, template placeholders and numbers stay exact.
  return text.replace(new RegExp(NAME_RE.source + "|https?:\\/\\/[^\\s<>\"']+|[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}|\\{[a-zA-Z]+\\}|\\d+(?:[.,:\\/\\u2013-]\\d+)*", "gi"), (m) => token(tokens, m));
}

function protectValue(source) {
  const tokens = [];
  const hasTags = /<\/?[a-zA-Z][^>]*>/.test(source);
  let html = source;
  if (hasTags) {
    // Whole code/kbd/svg atoms stay byte-for-byte.
    html = html.replace(/<(code|kbd|samp|svg)\b[\s\S]*?<\/\1>/gi, (m) => token(tokens, m));
    html = html.replace(/<\/?[a-zA-Z][^>]*>/g, (m) => token(tokens, m));
  }
  // Decode entities in text; tokens contain no entities at this point.
  html = decodeEntities(html);
  // Protect names/numbers only outside existing tokens.
  html = html.split(/(\{\{\d+\}\})/).map((part) => (TOKEN_RE.test(part) ? part : protectText(part, tokens))).join("");
  return { source, protectedText: cleanText(html), tokens, hasTags };
}

function restoreValue(translatedRaw, prepared) {
  // The public endpoint sometimes drops one closing brace (for example
  // "{{0}ऐप्स" in Hindi). Put missing braces back before checking tokens.
  const normalized = String(translatedRaw || "")
    .replace(/\[\[\s*(\d+)\s*\]\]/g, "{{$1}}")
    .replace(/\{\{\s*(\d+)\s*\}\}?/g, "{{$1}}")
    .replace(/(^|[^{])\{\s*(\d+)\s*\}\}/g, "$1{{$2}}");
  // Verify every token appears exactly as often as in the source.
  const want = new Map();
  for (const m of prepared.protectedText.matchAll(/\{\{\d+\}\}/g)) want.set(m[0], (want.get(m[0]) || 0) + 1);
  const got = new Map();
  for (const m of normalized.matchAll(/\{\{\d+\}\}/g)) got.set(m[0], (got.get(m[0]) || 0) + 1);
  for (const [t, count] of want) {
    if ((got.get(t) || 0) !== count) return null;
  }
  for (const t of got.keys()) {
    if (!want.has(t)) return null;
  }
  let out = "";
  const parts = normalized.split(/(\{\{\d+\}\})/);
  for (const part of parts) {
    const m = part.match(/^\{\{(\d+)\}\}$/);
    if (m) {
      const original = prepared.tokens[Number(m[1])];
      if (original == null) return null;
      out += original;
    } else if (prepared.hasTags) {
      out += escapeHtml(part);
    } else {
      out += part;
    }
  }
  out = cleanText(out);
  // The batch endpoint sometimes lowercases the first word of a short title.
  const sourceText = cleanText(decodeEntities(String(prepared.source || "").replace(/<[^>]+>/g, " ")));
  if (/^[A-Z]/.test(sourceText) && /^[a-z]/.test(out)) out = out[0].toUpperCase() + out.slice(1);
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alternateTokens = (text) => text.replace(/\{\{(\d+)\}\}/g, "[[$1]]");

async function translateOneBatch(lang, texts) {
  const params = new URLSearchParams();
  params.set("client", "dict-chrome-ex");
  params.set("sl", "en");
  params.set("tl", lang);
  for (const text of texts) params.append("q", text);
  const response = await fetch("https://clients5.google.com/translate_a/t?" + new URLSearchParams({ client: "dict-chrome-ex", sl: "en", tl: lang }).toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      "User-Agent": "Mozilla/5.0 (ApexDaily translation helper)"
    },
    body: params.toString()
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data) || data.length !== texts.length) {
    throw new Error("Unexpected response shape");
  }
  return data.map((item) => (typeof item === "string" ? item : Array.isArray(item) && typeof item[0] === "string" ? item[0] : ""));
}

async function translateItems(lang, items, cache) {
  const pending = items.filter((item) => !(item.id in cache));
  let done = 0;
  let failed = 0;
  const BATCH_CHARS = 3200;
  const BATCH_COUNT = 20;
  let batch = [];
  let chars = 0;
  const flush = async () => {
    if (!batch.length) return;
    const current = batch;
    batch = [];
    chars = 0;
    const payload = current.map((i) => i.prepared.protectedText);
    let results = null;
    for (let attempt = 1; attempt <= 4 && results === null; attempt += 1) {
      try {
        results = await translateOneBatch(lang, payload);
      } catch (error) {
        if (attempt === 4) {
          console.error(`  batch failed after retries: ${error.message}`);
        } else {
          await sleep(800 * attempt * attempt);
        }
      }
    }
    if (results === null) {
      // Retry one string at a time so one bad item does not lose the batch.
      for (const item of current) {
        let ok = false;
        for (let attempt = 1; attempt <= 2 && !ok; attempt += 1) {
          try {
            const text = attempt === 2 ? alternateTokens(item.prepared.protectedText) : item.prepared.protectedText;
            const [one] = await translateOneBatch(lang, [text]);
            const restored = restoreValue(one, item.prepared);
            if (restored !== null) {
              cache[item.id] = restored;
              ok = true;
            }
          } catch (error) {
            await sleep(1000 * attempt);
          }
        }
        if (!ok) {
          failed += 1;
          console.error(`  could not translate: ${item.id.slice(0, 80)}`);
        }
        done += 1;
      }
    } else {
      for (let i = 0; i < current.length; i += 1) {
        const item = current[i];
        let restored = restoreValue(results[i], item.prepared);
        if (restored === null) {
          // Retry once alone with a short pause.
          try {
            await sleep(400);
            const [one] = await translateOneBatch(lang, [item.prepared.protectedText]);
            restored = restoreValue(one, item.prepared);
          } catch (error) {
            restored = null;
          }
          if (restored === null) {
            // Some languages drop a {{n}} token next to a word. Retry with [[n]].
            try {
              await sleep(200);
              const [one] = await translateOneBatch(lang, [alternateTokens(item.prepared.protectedText)]);
              restored = restoreValue(one, item.prepared);
            } catch (error) {
              restored = null;
            }
          }
        }
        if (restored === null) {
          failed += 1;
          console.error(`  token mismatch, kept English: ${item.id.slice(0, 80)}`);
        } else {
          cache[item.id] = restored;
        }
        done += 1;
      }
    }
    saveCache(lang, cache);
    if (done % 100 < current.length || done === pending.length) {
      console.log(`  ${lang}: ${done}/${pending.length} (${failed} failed)`);
    }
    await sleep(120);
  };
  for (const item of pending) {
    const len = item.prepared.protectedText.length;
    if (batch.length && (batch.length >= BATCH_COUNT || chars + len > BATCH_CHARS)) {
      await flush();
    }
    batch.push(item);
    chars += len;
  }
  await flush();
  return failed;
}

function cachePath(lang) {
  return join(I18N_DIR, ".cache", `${lang}.json`);
}
function saveCache(lang, cache) {
  const file = cachePath(lang);
  mkdirSync(join(I18N_DIR, ".cache"), { recursive: true });
  writeFileSync(file, JSON.stringify(cache), "utf8");
}
function loadCache(lang) {
  return loadJson(cachePath(lang), {});
}

function buildItems() {
  const items = [];
  const seen = new Set();
  const add = (id, source) => {
    if (seen.has(id)) return;
    seen.add(id);
    const text = cleanText(source);
    if (!text) return;
    items.push({ id, prepared: protectValue(source) });
  };
  for (const [key, value] of Object.entries(COMMON)) add("common:" + key, value);
  for (const [page, map] of Object.entries(PAGE_SOURCES)) {
    for (const [key, value] of Object.entries(map)) add("page:" + page + ":" + key, value);
  }
  for (const [key, value] of Object.entries(EN)) add("dotted:" + key, value);
  return items;
}

async function main() {
  for (const lang of langs) {
    console.log(`Translating ${lang}...`);
    const cache = loadCache(lang);
    const items = buildItems();
    const failed = await translateItems(lang, items, cache);
    const get = (id, fallback) => (typeof cache[id] === "string" && cache[id] ? cache[id] : fallback);

    // Existing shared file keeps its current translations for the original keys.
    const target = loadJson(join(I18N_DIR, `${lang}.json`), {});
    const merged = {};
    // 1. Dotted navigation/footer/consent keys from en.json.
    for (const [key, value] of Object.entries(EN)) {
      merged[key] = typeof target[key] === "string" && target[key] ? target[key] : get("dotted:" + key, value);
    }
    // 2. Shared source strings (header/footer boilerplate, notices, repeated labels).
    for (const [key, value] of Object.entries(COMMON)) {
      merged[key] = get("common:" + key, value);
    }
    const sortedMerged = {};
    for (const key of Object.keys(merged).sort()) sortedMerged[key] = merged[key];
    writeFileSync(join(I18N_DIR, `${lang}.json`), JSON.stringify(sortedMerged, null, 2) + "\n", "utf8");

    // 3. Per-page dictionaries.
    for (const [page, map] of Object.entries(PAGE_SOURCES)) {
      const out = {};
      for (const key of Object.keys(map).sort()) {
        out[key] = get("page:" + page + ":" + key, map[key]);
      }
      const file = join(PAGES_DIR, lang, `${page}.json`);
      mkdirSync(join(file, ".."), { recursive: true });
      writeFileSync(file, JSON.stringify(out, null, 2) + "\n", "utf8");
    }
    console.log(`Wrote ${lang}: ${Object.keys(sortedMerged).length} shared keys, ${Object.keys(PAGE_SOURCES).length} page files. Failed: ${failed}`);
  }
}

export { protectValue, restoreValue, translateOneBatch };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
