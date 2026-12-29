#!/usr/bin/env node
// Builds the Cloudflare Pages output folder for app.apexdaily.work.
// It copies the Facebook Page Auto Post page and the assets it loads into dist-app/.
// The blog stays on GitHub Pages at https://apexdaily.work.
//
// Run from the repo root:  node scripts/build-app.mjs
// Cloudflare Pages settings: build command "node scripts/build-app.mjs", output directory "dist-app".

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist-app");

const APP_ORIGIN = "https://app.apexdaily.work";
const BLOG_ORIGIN = "https://apexdaily.work";
const APP_PATH = "tools/facebook-auto-post.html";

// Files the tool page loads with relative paths. They are copied to the same path in dist-app/.
const COPY = [
  "styles.css",
  "script.js",
  "consent.js",
  "apexdaily-config.js",
  "favicon.svg",
  "favicon.ico",
  "apple-touch-icon.png",
  "feed.xml",
  "assets/logo-header.webp",
];

const localPaths = new Set(COPY);
localPaths.add(APP_PATH);

function copyFile(rel) {
  const from = path.join(root, rel);
  const to = path.join(out, rel);
  if (!fs.existsSync(from)) throw new Error("Missing file: " + rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function rewriteToolPage(html) {
  // script.js reads data-base for post links and posts.json. Point them at the blog.
  let page = html.replace('<body data-base="../">', `<body data-base="${BLOG_ORIGIN}/">`);

  // Canonical and social URL now point at the app domain.
  page = page.replace(
    /<link rel="canonical" href="[^"]*">/,
    `<link rel="canonical" href="${APP_ORIGIN}/${APP_PATH}">`
  );
  page = page.replace(
    /<meta property="og:url" content="[^"]*">/,
    `<meta property="og:url" content="${APP_ORIGIN}/${APP_PATH}">`
  );

  // Relative links and sources:
  // - copied app assets stay relative
  // - the tool page itself points at its app path
  // - every other relative link points at the blog on apexdaily.work
  page = page.replace(/\b(href|src)="\.\.\/([^"]+)"/g, (match, attr, rest) => {
    const q = rest.indexOf("?");
    const file = q === -1 ? rest : rest.slice(0, q);
    if (file === APP_PATH) return `${attr}="/${APP_PATH}"`;
    if (localPaths.has(file)) return match;
    return `${attr}="${BLOG_ORIGIN}/${rest}"`;
  });

  return page;
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const rel of COPY) copyFile(rel);

const page = rewriteToolPage(fs.readFileSync(path.join(root, APP_PATH), "utf8"));
const pageOut = path.join(out, APP_PATH);
fs.mkdirSync(path.dirname(pageOut), { recursive: true });
fs.writeFileSync(pageOut, page, "utf8");

console.log("Wrote dist-app with the tool page and " + COPY.length + " files.");
