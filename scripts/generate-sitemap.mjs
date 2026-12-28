#!/usr/bin/env node
// Rebuilds sitemap.xml from the static page list below and every entry in posts.json.
// Run from the repository root:  node scripts/generate-sitemap.mjs
// If you connect a custom domain, change BASE below to the new address.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://apexdaily.work/";

// Static pages. "url" is the path after BASE. "file" is the file used for the lastmod date.
const STATIC = [
  { url: "", file: "index.html", changefreq: "daily", priority: "1.0" },
  { url: "tools/index.html", file: "tools/index.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/subscription-cost-calculator.html", file: "tools/subscription-cost-calculator.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/grocery-budget-planner.html", file: "tools/grocery-budget-planner.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/focus-timer.html", file: "tools/focus-timer.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/sleep-calculator.html", file: "tools/sleep-calculator.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/emergency-fund-calculator.html", file: "tools/emergency-fund-calculator.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/shorts-maker.html", file: "tools/shorts-maker.html", changefreq: "monthly", priority: "0.7" },
  { url: "tools/facebook-auto-post.html", file: "tools/facebook-auto-post.html", changefreq: "monthly", priority: "0.7" },
  { url: "data-deletion.html", file: "data-deletion.html", changefreq: "yearly", priority: "0.2" },
  { url: "how-it-works.html", file: "how-it-works.html", changefreq: "monthly", priority: "0.5" },
  { url: "about.html", file: "about.html", changefreq: "monthly", priority: "0.5" },
  { url: "community.html", file: "community.html", changefreq: "monthly", priority: "0.5" },
  { url: "subscribe.html", file: "subscribe.html", changefreq: "monthly", priority: "0.4" },
  { url: "contact.html", file: "contact.html", changefreq: "monthly", priority: "0.4" },
  { url: "privacy.html", file: "privacy.html", changefreq: "yearly", priority: "0.3" },
  { url: "terms.html", file: "terms.html", changefreq: "yearly", priority: "0.3" },
  { url: "sitemap.html", file: "sitemap.html", changefreq: "monthly", priority: "0.2" },
];

// Pages that must stay out of the sitemap:
// - 404.html: error page, noindex
// - post.html: template page; each article has its own URL in posts/
// - posts/plan-your-week-15-minutes.html, posts/declutter-one-room-weekend.html,
//   posts/desk-stretches.html: redirect pages, noindex

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function dirtyFiles() {
  try {
    return new Set(
      execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: root })
        .toString()
        .split("\n")
        .filter(Boolean)
        .map((line) => line.slice(3).trim().replace(/\\/g, "/"))
    );
  } catch (error) {
    return new Set();
  }
}

const DIRTY = dirtyFiles();

function fileDate(file) {
  // Files with uncommitted changes get today's date.
  if (DIRTY.has(file)) return new Date().toISOString().slice(0, 10);
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { cwd: root })
      .toString()
      .trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(out)) return out;
  } catch (error) {
    // Not a git checkout, or git is not installed. Fall through to the file date.
  }
  const full = path.join(root, file);
  if (fs.existsSync(full)) return fs.statSync(full).mtime.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

const posts = JSON.parse(fs.readFileSync(path.join(root, "posts.json"), "utf8"));
const postList = Array.isArray(posts) ? posts : posts.posts || [];

const entries = [];
const seen = new Set();

for (const item of STATIC) {
  const loc = BASE + item.url;
  if (seen.has(loc)) continue;
  if (!fs.existsSync(path.join(root, item.file))) {
    console.warn("Skip (missing file): " + item.file);
    continue;
  }
  seen.add(loc);
  entries.push({ loc, lastmod: fileDate(item.file), changefreq: item.changefreq, priority: item.priority });
}

for (const post of postList) {
  const file = post.file || "posts/" + post.slug + ".html";
  if (!fs.existsSync(path.join(root, file))) {
    console.warn("Skip (missing post file): " + file);
    continue;
  }
  const loc = BASE + file.replace(/^\.?\//, "");
  if (seen.has(loc)) continue;
  seen.add(loc);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(post.date || "") ? post.date : fileDate(file);
  entries.push({ loc, lastmod: date, changefreq: "monthly", priority: "0.8" });
}

// Keep articles (priority 0.8) together in posts.json order (newest first).
const head = entries.filter((item) => item.priority !== "0.8");
const articles = entries.filter((item) => item.priority === "0.8");

const lines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
];
for (const item of head.concat(articles)) {
  lines.push("  <url>");
  lines.push("    <loc>" + xmlEscape(item.loc) + "</loc>");
  lines.push("    <lastmod>" + xmlEscape(item.lastmod) + "</lastmod>");
  lines.push("    <changefreq>" + item.changefreq + "</changefreq>");
  lines.push("    <priority>" + item.priority + "</priority>");
  lines.push("  </url>");
}
lines.push("</urlset>");
lines.push("");

fs.writeFileSync(path.join(root, "sitemap.xml"), lines.join("\n"), "utf8");
console.log("Wrote sitemap.xml with " + entries.length + " URLs");
