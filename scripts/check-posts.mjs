#!/usr/bin/env node
// Article publish check for ApexDaily.
// Reads only: it never changes a file and needs no keys.
// Run from the repo root:  node scripts/check-posts.mjs
// Or point at another copy: node scripts/check-posts.mjs --root path/to/site

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const rootArg = args.indexOf("--root");
const root = rootArg !== -1 && args[rootArg + 1]
  ? path.resolve(args[rootArg + 1])
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const BASE = "https://apexdaily.work/";
const REQUIRED = ["slug", "title", "date", "category", "author", "excerpt", "readTime", "tags", "file"];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const problems = [];
function report(where, message) {
  problems.push(where + ": " + message);
}
function attr(html, re) {
  const m = html.match(re);
  return m ? m[1] : null;
}
function decodeEntities(text) {
  return String(text)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function loadPosts() {
  const file = path.join(root, "posts.json");
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (error) {
    report("posts.json", "cannot read the file (" + error.code + ")");
    return [];
  }
  let list;
  try {
    list = JSON.parse(raw);
  } catch (error) {
    report("posts.json", "is not valid JSON (" + error.message + ")");
    return [];
  }
  if (!Array.isArray(list)) {
    report("posts.json", "must contain a list of posts");
    return [];
  }
  return list;
}

function loadSitemapUrls() {
  const file = path.join(root, "sitemap.xml");
  let xml;
  try {
    xml = fs.readFileSync(file, "utf8");
  } catch (error) {
    report("sitemap.xml", "cannot read the file (" + error.code + ")");
    return null;
  }
  const urls = new Set();
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    urls.add(m[1].trim());
  }
  return urls;
}

const posts = loadPosts();
const sitemapUrls = loadSitemapUrls();

if (posts.length === 0 && problems.length === 0) {
  report("posts.json", "has no posts");
}

const seenSlugs = new Map();
const seenFiles = new Map();

posts.forEach((post, index) => {
  const label = "posts.json entry " + (index + 1) + (post && post.slug ? ' ("' + post.slug + '")' : "");

  if (!post || typeof post !== "object") {
    report(label, "must be an object");
    return;
  }

  for (const key of REQUIRED) {
    const value = post[key];
    if (value === undefined || value === null || value === "") {
      report(label, "is missing the field '" + key + "'");
    } else if (key === "tags" && (!Array.isArray(value) || value.some(t => typeof t !== "string" || !t.trim()))) {
      report(label, "'tags' must be a list of words");
    } else if (key !== "tags" && typeof value !== "string") {
      report(label, "'" + key + "' must be text");
    }
  }

  const slug = typeof post.slug === "string" ? post.slug : "";
  const file = typeof post.file === "string" ? post.file : "";

  if (slug) {
    if (!SLUG_RE.test(slug)) report(label, "slug must use lowercase letters, numbers and single hyphens");
    if (seenSlugs.has(slug)) report(label, "slug is used twice (also entry " + seenSlugs.get(slug) + ")");
    else seenSlugs.set(slug, index + 1);
    if (file && file !== "posts/" + slug + ".html") {
      report(label, "'file' must be posts/" + slug + ".html");
    }
  }

  if (file) {
    if (seenFiles.has(file)) report(label, "'file' is used twice (also entry " + seenFiles.get(file) + ")");
    else seenFiles.set(file, index + 1);
  }

  if (typeof post.date === "string") {
    if (!DATE_RE.test(post.date) || Number.isNaN(Date.parse(post.date + "T00:00:00Z"))) {
      report(label, "date must look like 2026-12-28");
    }
  }

  if (typeof post.title === "string" && post.title.trim().length < 8) {
    report(label, "title is too short");
  }
  if (typeof post.excerpt === "string" && (post.excerpt.trim().length < 40 || post.excerpt.length > 300)) {
    report(label, "excerpt should be 40 to 300 characters");
  }

  // Page checks
  if (file) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) {
      report(file, "file does not exist");
    } else {
      const html = fs.readFileSync(full, "utf8");
      const title = attr(html, /<title>([^<]+)<\/title>/i);
      if (!title || !title.trim()) report(file, "is missing a <title>");
      const h1 = attr(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i);
      if (!h1 || !h1.replace(/<[^>]+>/g, "").trim()) report(file, "is missing an <h1> heading");

      const desc = attr(html, /<meta\s+name="description"\s+content="([^"]*)"/i);
      if (!desc) {
        report(file, 'is missing <meta name="description">');
      } else {
        const len = decodeEntities(desc).length;
        if (len < 120 || len > 180) {
          report(file, "meta description is " + len + " characters; it must be 120 to 180");
        }
      }

      const canonical = attr(html, /<link\s+rel="canonical"\s+href="([^"]*)"/i);
      const wantCanonical = BASE + "posts/" + slug + ".html";
      if (!canonical) report(file, "is missing a canonical link");
      else if (canonical !== wantCanonical) report(file, "canonical link is " + canonical + "; it must be " + wantCanonical);

      const robots = attr(html, /<meta\s+name="robots"\s+content="([^"]*)"/i);
      if (robots && /noindex/i.test(robots)) {
        report(file, "has noindex, so it must not be listed in posts.json");
      }

      if (/<meta\s+name="keywords"/i.test(html)) {
        report(file, 'has a meta keywords tag; remove it');
      }
    }

    if (sitemapUrls && !sitemapUrls.has(BASE + file)) {
      report(file, "is not in sitemap.xml. Run: node scripts/generate-sitemap.mjs");
    }
  }
});

// Files in posts/ that are not in posts.json must be marked noindex redirects.
const postsDir = path.join(root, "posts");
if (fs.existsSync(postsDir)) {
  for (const name of fs.readdirSync(postsDir)) {
    if (!name.endsWith(".html") || name.startsWith("_")) continue;
    const rel = "posts/" + name;
    if (seenFiles.has(rel)) continue;
    const html = fs.readFileSync(path.join(root, rel), "utf8");
    const robots = attr(html, /<meta\s+name="robots"\s+content="([^"]*)"/i);
    if (!robots || !/noindex/i.test(robots)) {
      report(rel, "is in posts/ but not in posts.json, and it is not marked noindex. Add it to posts.json or mark it as a redirect.");
    }
  }
}

if (problems.length) {
  console.error("Article check failed with " + problems.length + " problem" + (problems.length === 1 ? "" : "s") + ":");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}

console.log("Article check passed: " + posts.length + " posts checked (posts.json, pages, canonical links, descriptions and sitemap.xml).");
