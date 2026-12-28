#!/usr/bin/env node
// Adds the Shorts Maker and Facebook Page Auto Post links to the Tools menu,
// the mobile drawer and the footer of every HTML page. Safe to run again:
// links that are already present are skipped.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TOOLS = [
  { file: "tools/shorts-maker.html", key: "tools.shorts", label: "Shorts Maker" },
  { file: "tools/facebook-auto-post.html", key: "tools.autopost", label: "Facebook Page Auto Post" },
];
const ANCHOR = "tools/emergency-fund-calculator.html";

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "backend" || entry.name === "i18n" || entry.name === "assets") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

let changed = 0;
for (const full of walk(root)) {
  let html = fs.readFileSync(full, "utf8");
  const original = html;
  // Find every link to the anchor (nav dropdown <li><a ...>, drawer <a ...>, footer <li><a ...>).
  const re = /^([ \t]*)<li><a href="([^"]*)tools\/emergency-fund-calculator\.html">.*<\/a><\/li>\r?$/gm;
  html = html.replace(re, (line, indent, prefix) => {
    if (html.includes(prefix + "tools/shorts-maker.html")) return line;
    const eol = line.endsWith("\r") ? "\r" : "";
    const extra = TOOLS.map(t =>
      `${indent}<li><a href="${prefix}${t.file}"><span data-i18n="${t.key}">${t.label}</span></a></li>${eol}`
    ).join("\n");
    return line + "\n" + extra;
  });
  if (html === original) continue;
  fs.writeFileSync(full, html);
  changed++;
  console.log("updated", path.relative(root, full));
}
console.log("Done. Files changed:", changed);
