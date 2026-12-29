/* Shared helpers for the ApexDaily translation toolkit.
 * No dependencies. The same clean-up rule is used when strings are extracted
 * from the English pages and when script.js looks a text up in the browser.
 *
 * Pages are split into small translation units: a paragraph, list item,
 * heading, link, button or label together with its inline links and marks.
 * The key is the plain English text of the unit. The value is the translation
 * with the same inline HTML tags kept in place. This keeps links, <strong>
 * and code spans exact while giving the translator a full sentence.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const LANGS = ["en", "es", "fr", "pt", "de", "ar", "hi", "id"];
export const TRANSLATED_LANGS = LANGS.filter((code) => code !== "en");
export const SITE_ROOT = process.cwd();
export const I18N_DIR = join(SITE_ROOT, "i18n");
export const PAGES_DIR = join(I18N_DIR, "pages");

export const TEXT_ATTRS = ["aria-label", "title", "placeholder", "alt"];

export function isRedirectStub(relPath) {
  if (!relPath.startsWith("posts/")) return false;
  try {
    return /http-equiv="refresh"/i.test(readFileSync(join(SITE_ROOT, relPath), "utf8"));
  } catch {
    return false;
  }
}

export function isTranslatablePage(relPath) {
  const p = relPath.split(sep).join("/");
  if (!p.endsWith(".html")) return false;
  if (p === "google5f62a93b2eadaffd.html") return false;
  if (/^(scripts|backend|newsletter|node_modules)\//.test(p)) return false;
  if (isRedirectStub(p)) return false;
  return true;
}

export function listHtmlFiles(dir = SITE_ROOT, out = []) {
  for (const entry of readdirSync(dir)) {
    if ([".git", "node_modules", "backend", "newsletter", "scripts", "assets"].includes(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) listHtmlFiles(full, out);
    else if (entry.endsWith(".html")) out.push(relative(SITE_ROOT, full).split(sep).join("/"));
  }
  return out.sort();
}

export function listTranslatablePages() {
  return listHtmlFiles().filter(isTranslatablePage);
}

export function pageId(relPath) {
  const p = relPath.split(sep).join("/").replace(/^\.\//, "");
  if (p === "index.html" || p === "") return "index";
  if (p === "tools/index.html") return "tools/index";
  return p.replace(/\.html$/, "");
}

export function pageIdFromPath(pathname) {
  let p = String(pathname || "").replace(/\\/g, "/").replace(/^\/+/, "");
  if (!p || p === "index.html") return "index";
  if (p.endsWith("/")) p += "index.html";
  if (!p.endsWith(".html")) p += ".html";
  return pageId(p);
}

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  middot: "\u00b7", copy: "\u00a9", reg: "\u00ae", trade: "\u2122",
  mdash: "\u2014", ndash: "\u2013", hellip: "\u2026",
  rsquo: "\u2019", lsquo: "\u2018", ldquo: "\u201c", rdquo: "\u201d",
  times: "\u00d7", divide: "\u00f7", rarr: "\u2192", larr: "\u2190",
  uarr: "\u2191", darr: "\u2193", bull: "\u2022", deg: "\u00b0",
  euro: "\u20ac", pound: "\u00a3", yen: "\u00a5", cent: "\u00a2",
  frac12: "\u00bd", frac14: "\u00bc", frac34: "\u00be",
  laquo: "\u00ab", raquo: "\u00bb", shy: "\u00ad", zwj: "\u200d", zwnj: "\u200c"
};

export function decodeEntities(value) {
  return String(value || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (all, name) => {
      const lower = name.toLowerCase();
      return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower) ? NAMED_ENTITIES[lower] : all;
    });
}

export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function cleanText(text) {
  return String(text == null ? "" : text).replace(/\s+/g, " ").trim();
}

export function isTranslatableString(text) {
  const value = cleanText(text);
  if (value.length < 2) return false;
  if (!/[A-Za-z]/.test(value)) return false;
  if (/^(https?:|mailto:|www\.)/i.test(value)) return false;
  if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(value)) return false;
  if (/^[a-z0-9-]+\.(html|json|css|js|xml|txt|webp|png|svg|jpe?g)$/i.test(value)) return false;
  return true;
}

const SKIP_CLASSES = new Set([
  "brand", "brand-word", "brand-apex", "brand-daily", "brand-logo",
  "lang-switch", "lang-menu", "drawer-lang", "drawer-lang-list", "lang-name", "lang-code", "drawer-lang-current",
  "footer-copy", "footer-brand", "no-translate"
]);
const SKIP_TAGS = new Set(["script", "style", "noscript", "svg", "template", "head"]);
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
/* Tags that are inline and part of a sentence unit. */
const INLINE_TAGS = new Set([
  "a", "abbr", "b", "bdi", "bdo", "br", "button", "cite", "code", "data", "del", "dfn", "em",
  "i", "ins", "kbd", "label", "mark", "q", "rp", "rt", "ruby", "s", "samp", "small", "span",
  "strong", "sub", "sup", "time", "u", "var", "wbr", "img", "input", "select", "textarea", "option", "svg"
]);
/* Elements that form their own block, so a unit cannot wrap around them. */
const BLOCK_TAGS = new Set([
  "address", "article", "aside", "blockquote", "details", "dialog", "dd", "div", "dl", "dt",
  "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6",
  "header", "hgroup", "hr", "li", "main", "nav", "ol", "p", "pre", "section", "summary",
  "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul"
]);
/* Elements kept byte-for-byte inside a unit and not sent to the translator. */
const ATOM_TAGS = new Set(["code", "kbd", "samp", "svg", "img", "input", "select", "textarea", "br", "button"]);
/* Elements whose contents should never be translated at all. */
const HARD_SKIP_TAGS = new Set(["script", "style", "noscript", "pre", "template", "head"]);

function parseAttrs(raw) {
  const attrs = {};
  const re = /([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const name = m[1].toLowerCase();
    attrs[name] = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : "";
  }
  return attrs;
}

function parseHtml(html) {
  const source = String(html).replace(/<!--[\s\S]*?-->/g, " ").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, " ");
  const root = { type: "root", tag: "#root", children: [] };
  const stack = [root];
  let i = 0;
  while (i < source.length) {
    if (source.startsWith("<!", i)) {
      const end = source.indexOf(">", i);
      i = end === -1 ? source.length : end + 1;
      continue;
    }
    if (source[i] === "<") {
      if (source[i + 1] === "/") {
        const end = source.indexOf(">", i);
        const name = source.slice(i + 2, end === -1 ? source.length : end).trim().toLowerCase().split(/\s+/)[0];
        for (let j = stack.length - 1; j > 0; j -= 1) {
          if (stack[j].tag === name) { stack.length = j; break; }
        }
        i = end === -1 ? source.length : end + 1;
        continue;
      }
      let j = i + 1;
      let quote = "";
      while (j < source.length) {
        const ch = source[j];
        if (quote) { if (ch === quote) quote = ""; }
        else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === ">") break;
        j += 1;
      }
      const raw = source.slice(i + 1, j);
      const tm = raw.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
      if (!tm) { i = j + 1; continue; }
      const tag = tm[1].toLowerCase();
      const attrRaw = raw.slice(tm[0].length).replace(/\/\s*$/, "");
      const attrs = parseAttrs(attrRaw);
      if (HARD_SKIP_TAGS.has(tag)) {
        const closeRe = new RegExp("</" + tag + "\\s*>", "i");
        const rest = source.slice(j + 1);
        const m = closeRe.exec(rest);
        i = m ? j + 1 + m.index + m[0].length : source.length;
        if (tag === "script" && !attrs.src && !/ld\+json/i.test(attrs.type || "")) {
          // Inline scripts are read separately for tool messages.
        }
        continue;
      }
      const node = {
        type: "element",
        tag,
        attrs,
        open: source.slice(i, j + 1),
        children: [],
        selfClosing: /\/\s*$/.test(raw) || VOID_TAGS.has(tag)
      };
      stack[stack.length - 1].children.push(node);
      if (!node.selfClosing) stack.push(node);
      i = j + 1;
      continue;
    }
    let next = source.indexOf("<", i);
    if (next === -1) next = source.length;
    if (next > i) stack[stack.length - 1].children.push({ type: "text", value: source.slice(i, next) });
    i = next;
  }
  return root;
}

function isSkippedElement(node) {
  if (node.type !== "element") return false;
  if (HARD_SKIP_TAGS.has(node.tag)) return true;
  if ("data-no-i18n" in node.attrs || "data-no-translate" in node.attrs) return true;
  if ("data-i18n" in node.attrs) return true;
  const classes = String(node.attrs.class || "").split(/\s+/).filter(Boolean);
  if (classes.some((c) => SKIP_CLASSES.has(c))) return true;
  return false;
}

function getText(node) {
  if (node.type === "text") return decodeEntities(node.value);
  let out = "";
  for (const child of node.children || []) out += getText(child);
  return out;
}

function serializeChildren(node) {
  let out = "";
  for (const child of node.children || []) {
    if (child.type === "text") out += child.value;
    else out += child.open + (child.selfClosing ? "" : serializeChildren(child) + "</" + child.tag + ">");
  }
  return out.trim();
}

function hasBlockDescendant(node) {
  for (const child of node.children || []) {
    if (child.type !== "element") continue;
    if (BLOCK_TAGS.has(child.tag) && !ATOM_TAGS.has(child.tag)) return true;
    if (hasBlockDescendant(child)) return true;
  }
  return false;
}
function hasControlOrIdDescendant(node) {
  for (const child of node.children || []) {
    if (child.type !== "element") continue;
    if (child.tag === "input" || child.tag === "select" || child.tag === "textarea" || child.tag === "button") return true;
    if (child.attrs.id) return true;
    if ("data-i18n" in child.attrs) return true;
    if (hasControlOrIdDescendant(child)) return true;
  }
  return false;
}

/* Only these elements may become a translation unit. Layout containers always
 * recurse to their children, so two sibling buttons are never merged. */
const UNIT_TAGS = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "figcaption",
  "summary", "dt", "dd", "td", "th", "caption", "legend", "option",
  "button", "a", "label", "strong", "em", "b", "i", "small", "mark", "time", "span", "cite", "q"
]);

/* If an element only wraps one inline element (for example <li><a>Text</a></li>),
 * translate the inner element instead. That keeps the stored HTML as plain
 * text and avoids two different markup versions for the same English text. */
function isSingleWrapper(node) {
  const elems = (node.children || []).filter((c) => c.type === "element");
  if (elems.length !== 1) return false;
  const only = elems[0];
  if (ATOM_TAGS.has(only.tag)) return false;
  if (!INLINE_TAGS.has(only.tag) && !["p", "li", "div"].includes(only.tag)) return false;
  return cleanText(getText(only)) === cleanText(getText(node));
}

/* Two or more element children with no words between them are a group (for
 * example two card spans inside a link), not one sentence. Recurse instead. */
function isElementGroup(node) {
  const elems = (node.children || []).filter((c) => c.type === "element");
  if (elems.length < 2) return false;
  return !(node.children || []).some((c) => c.type === "text" && cleanText(c.value).length > 0);
}

/* A unit is an element whose text sits inside one sentence-like block. */
function canBeUnit(node) {
  if (node.type !== "element" || isSkippedElement(node)) return false;
  if (!UNIT_TAGS.has(node.tag)) return false;
  if (isSingleWrapper(node)) return false;
  if (isElementGroup(node)) return false;
  if (hasBlockDescendant(node)) return false;
  if (hasControlOrIdDescendant(node)) return false;
  // A unit cannot contain a hard skip atom wrapper (code/svg are fine as atoms, but they are handled in serialize).
  const text = cleanText(getText(node));
  if (!isTranslatableString(text)) return false;
  return true;
}

function parseInlineAtoms(node, out) {
  for (const child of node.children || []) {
    if (child.type === "text") out.push(child);
    else if (ATOM_TAGS.has(child.tag)) out.push({ type: "atom", value: child.open + (child.selfClosing ? "" : serializeChildren(child) + "</" + child.tag + ">") });
    else parseInlineAtoms(child, out);
  }
  return out;
}

function serializeUnitHtml(node, textKeys) {
  // Keep normal inline tags (a, strong, span...) and replace code/svg/img etc as atoms.
  let out = "";
  for (const child of node.children || []) {
    if (child.type === "text") out += child.value;
    else if (ATOM_TAGS.has(child.tag)) out += child.open + (child.selfClosing ? "" : serializeChildren(child) + "</" + child.tag + ">");
    else out += child.open + (child.selfClosing ? "" : serializeUnitHtml(child, textKeys) + "</" + child.tag + ">");
  }
  return out.trim();
}

/* Traverse and collect translation units, stray text nodes and attributes. */
function walk(node, ctx) {
  if (node.type === "element") {
    if (isSkippedElement(node)) return;
    if (canBeUnit(node)) {
      const key = cleanText(getText(node));
      const html = serializeUnitHtml(node, {});
      if (isTranslatableString(key)) {
        if (ctx.values.has(key) && ctx.values.get(key) !== html) {
          ctx.conflicts.add(key);
          // Keep the first value, then let runtime fall back safely.
        } else {
          ctx.values.set(key, html);
        }
      }
      // Attributes inside the unit are collected too.
      collectAttrs(node, ctx);
      return;
    }
    collectAttrs(node, ctx);
    for (const child of node.children || []) walk(child, ctx);
    return;
  }
  if (node.type === "text") {
    const raw = node.value;
    const text = cleanText(decodeEntities(raw));
    if (isTranslatableString(text)) {
      const lead = raw.match(/^\s*/)[0];
      const tail = raw.match(/\s*$/)[0];
      ctx.stray.set(text, lead + text + tail);
    }
  }
}

function collectAttrs(node, ctx) {
  for (const name of TEXT_ATTRS) {
    if (typeof node.attrs[name] === "string") {
      const text = cleanText(decodeEntities(node.attrs[name]));
      if (isTranslatableString(text)) ctx.values.set(text, text);
    }
  }
  if (node.tag === "input" && /^(submit|button|reset)$/i.test(node.attrs.type || "") && node.attrs.value) {
    const text = cleanText(decodeEntities(node.attrs.value));
    if (isTranslatableString(text)) ctx.values.set(text, text);
  }
}

export function extractInlineScriptStrings(html) {
  const out = new Set();
  const re = /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const script = m[1];
    const literalRe = /"((?:[^"\\]|\\.){2,240})"|'((?:[^'\\]|\\.){2,240})'/g;
    let lit;
    while ((lit = literalRe.exec(script))) {
      let value = lit[1] != null ? lit[1] : lit[2];
      if (!value || value.includes("\n") || value.includes("\t")) continue;
      value = value.replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, "\\");
      const text = cleanText(value);
      if (!isTranslatableString(text) || text.length > 180) continue;
      // Only plain human-readable labels and sentences. Any code punctuation is ignored.
      if (!/^[A-Za-z][A-Za-z0-9\s.,'\u2019!?&%$\u2013\u2014-]*$/.test(text)) continue;
      if (/^(use strict|hover: hover|Subscription|Added|Start|Reset)$/i.test(text)) continue;
      if (/^(English|Espa\u00f1ol|Fran\u00e7ais|Portugu\u00eas|Deutsch|Bahasa Indonesia)$/i.test(text)) continue;
      if (/^(GET|POST|PUT|DELETE|click|input|change|keydown|submit|div|span|button|class|id|value|textContent|innerHTML|style|display|none|block|flex|true|false|focus|break|continue|function|return|const|var|let)$/.test(text)) continue;
      if (!/\s/.test(text) && !/^[A-Z][a-z]+$/.test(text)) continue;
      out.add(text);
    }
  }
  return out;
}

export function extractHeadStrings(html) {
  const out = new Set();
  const add = (value) => {
    const text = cleanText(decodeEntities(value));
    if (isTranslatableString(text)) out.add(text);
  };
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (title) add(title[1]);
  const metaRe = /<meta\b([^>]+)>/gi;
  let m;
  while ((m = metaRe.exec(html))) {
    const attrs = parseAttrs(m[1]);
    const key = (attrs.name || attrs.property || "").toLowerCase();
    if (["description", "og:title", "og:description", "twitter:title", "twitter:description"].includes(key)) {
      if (attrs.content) add(attrs.content);
    }
  }
  return out;
}

export function extractPage(relPath) {
  const full = join(SITE_ROOT, relPath);
  const html = readFileSync(full, "utf8");
  const tree = parseHtml(html);
  const ctx = { values: new Map(), stray: new Map(), conflicts: new Set() };
  const body = tree.children.find((c) => c.type === "element" && c.tag === "body") || tree;
  for (const child of body.children || []) walk(child, ctx);
  // Stray text nodes (text near a control or block) are plain keys.
  for (const [key, value] of ctx.stray) {
    if (!ctx.values.has(key)) ctx.values.set(key, cleanText(decodeEntities(value)));
  }
  const head = extractHeadStrings(html);
  for (const key of head) {
    if (!ctx.values.has(key)) ctx.values.set(key, key);
  }
  for (const key of extractInlineScriptStrings(html)) {
    if (!ctx.values.has(key)) ctx.values.set(key, key);
  }
  // Collapse whitespace in HTML values, keep tags.
  const values = {};
  for (const [key, value] of [...ctx.values.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    values[key] = value;
  }
  return { path: relPath, id: pageId(relPath), values, conflicts: [...ctx.conflicts], head: [...head] };
}

export function loadJson(file, fallback = {}) {
  if (!existsSync(file)) return fallback;
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`Invalid JSON in ${relative(SITE_ROOT, file)}: ${error.message}`);
  }
}
