# Site translations

ApexDaily is published in English (`en`) plus seven menu languages: Spanish (`es`), French (`fr`), Portuguese (`pt`), German (`de`), Arabic (`ar`), Hindi (`hi`) and Indonesian (`id`).

## How it works

- **Shared strings** live in `i18n/<lang>.json`. This includes the dotted keys from `i18n/en.json` (navigation, footer, buttons, consent, notices, categories, tool labels) and repeated page text from `i18n/common-source.json`.
- **Page strings** live in `i18n/pages/<lang>/<page-id>.json`. The key is the plain English text from the page. The value is the translation. Inline HTML is kept in the value, so links, bold text and highlights still work.
- **Source lists** live in `i18n/pages/source/<page-id>.json`. They hold the English text currently used on each page. Do not edit these by hand.
- `script.js` loads the shared file and the page file for the current page, then translates the page in the browser. It also translates the page title, meta description and common attributes (`aria-label`, `title`, `placeholder`, `alt`), links in `posts.json`, tool messages and text that scripts add later.
- The chosen language is saved in `localStorage` as `apexdaily-lang` and is kept on every page. `?lang=<code>` selects a language for one visit. The script sets `<html lang>` and `<html dir>` (Arabic is right-to-left).
- If a key or page file is missing, the English text stays in place. No text is left blank.
- Every translated page shows a note that the page was translated automatically. English is the original. On `privacy.html` and `terms.html` the note says the English version is the official version.
- Translating and writing files happens only on the build side. The site uses no paid service and no runtime translation API.

## New or changed article workflow

1. Add or edit the English HTML page as usual. For an article, also add its entry to `posts.json` and its URL to `sitemap.xml`.
2. Refresh the source lists:

   ```bash
   cd apexdaily-blog
   node scripts/i18n-extract.mjs --write
   ```

   To inspect one page first, run `node scripts/i18n-extract.mjs posts/my-new-article.html`.
3. Translate the new strings for all languages (or list only some codes):

   ```bash
   node scripts/i18n-fill.mjs pt es fr de ar hi id
   ```

   The filler keeps a resume cache in `i18n/.cache/<lang>.json`, so only new or changed text is sent. Delete that cache file to translate the whole language again.
4. Check coverage and integrity:

   ```bash
   node --check script.js
   node scripts/i18n-check.mjs
   ```

   The checker fails if a shared key, page file, or page string is missing. It also flags changed links or HTML tags, and changed numbers as warnings. It checks that the GoatCounter snippet appears once on every page.
5. Open the new page in a local server (`python -m http.server 8899 --bind 127.0.0.1`) in each changed language at laptop and phone widths. Read health and money pages carefully. Automatic translation can pick the wrong word for warnings, limits or amounts. Correct a bad value in `i18n/pages/<lang>/<page-id>.json` and run the checker again.
6. Commit the changed `i18n/` files with the page change. Do not commit `i18n/.cache/`.

## Rules for safe translations

- Numbers, limits, prices, dates, code and units are protected during translation and restored exactly. Do not remove or reorder placeholders such as `{{0}}` when editing a value by hand.
- Link URLs, `mailto:` addresses, images and code tags stay unchanged. Edit only the text between them.
- Keep product and brand names exact: ApexDaily, GoatCounter, AdSense, Gemini, Cloudflare, Turnstile, Resend, Facebook Page Auto Post, Shorts Maker. The filler protects these names.
- The automatic endpoint is free and unofficial. If it fails, the filler retries, and any string that still fails stays English and is counted in its report. Run the filler again later; the cache skips finished strings.
- English Privacy Policy and Terms of Use are the official legal texts. Translations are for help only and carry the official-version note.
- Redirect stubs (`posts/plan-your-week-15-minutes.html`, `posts/declutter-one-room-weekend.html`, `posts/desk-stretches.html`) and the Google verification file are not translated.

## Add a new language

1. Add a line to the `LANGUAGES` array at the top of `script.js`: `{ code: "xx", name: "Native name", dir: "ltr" }` (use `"rtl"` for right-to-left).
2. Add `"xx"` to `LANGS` in `scripts/i18n-lib.mjs`.
3. Run `node scripts/i18n-fill.mjs xx`, then `node scripts/i18n-check.mjs`.
4. Test the header, language menu and one article at phone and laptop widths.

## Commands at a glance

| Job | Command |
| --- | --- |
| List pages or inspect one page | `node scripts/i18n-extract.mjs [page.html]` |
| Refresh all source lists | `node scripts/i18n-extract.mjs --write` |
| Fill one language | `node scripts/i18n-fill.mjs pt` |
| Fill all languages | `node scripts/i18n-fill.mjs pt es fr de ar hi id` |
| Check coverage and links | `node scripts/i18n-check.mjs` |
| Check script syntax | `node --check script.js` |
