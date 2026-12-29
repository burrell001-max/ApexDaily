# ApexDaily Blog

Static blog for **apexdaily.work**, built for GitHub Pages. No backend, no build step, no dependencies. Every page is plain HTML, CSS and JavaScript.

## Files

| Path | What it does |
| --- | --- |
| `index.html` | Homepage. Loads `posts.json` and fills the stats bar, feature spotlight, latest grid (search + category filter), topic groups, FAQ and footer lists. Category deep links: `index.html?category=Money` or `index.html#category=Money`. |
| `post.html` | Reusable article template (`post.html?slug=<slug>`), kept for old bookmarks. Article cards link to `posts/<slug>.html`. Loads `posts.json` and the matching file in `posts/`. |
| `posts/` | One complete HTML file per article. Each file has its own meta tags, Open Graph tags, JSON-LD and a self-referencing canonical URL of `posts/<slug>.html`. |
| `posts.json` | The list of posts: `slug`, `title`, `date`, `category`, `author`, `excerpt`, `readTime`, `tags`, `file`. |
| `styles.css` | The only stylesheet. Mobile-first, cool teal and navy theme, Nunito from Google Fonts. |
| `theme.js` | Theme choice (Auto, Light, Dark). Runs in `<head>` before `styles.css`, saves the choice in `localStorage` (`apexdaily-theme`) and sets `data-theme` and `data-theme-mode` on `<html>`. |
| `script.js` | Header menu (hover and keyboard Tools and More dropdowns), language switcher, theme switch, mobile drawer, homepage sections, FAQ accordion, back-to-top, `post.html` template. |
| `i18n/` | One JSON file per language (`en`, `es`, `fr`, `pt`, `de`, `ar`, `hi`, `id`) with the UI strings used by `[data-i18n]` elements. |
| `assets/logo.png` | Full Apex Warrior emblem (512x512). Used in the featured card, post cards, footer, author line and JSON-LD `logo`. |
| `assets/logo-header.webp` | Small logo (192x192, 16 KB, WebP) made from `assets/logo.png`. Used in the header, footer, author line and author box of every page instead of the full file, so pages load faster. |
| `opengraph-image.png` | 1200x630 share image in the teal and navy palette. Used as `og:image` by every page. |
| `about.html`, `privacy.html`, `contact.html`, `terms.html` | Compliance pages for ad network review. |
| `community.html` | Community page with the house rules and GitHub Discussions comments through giscus (live, category Announcements). |
| `subscribe.html` | Follow page. Explains the RSS feed (`feed.xml`) and the Community page. There is no email form or newsletter. The contact email is `info@apexdaily.work`. |
| `tools/` | Free tools: `index.html` hub plus the subscription cost calculator, grocery budget planner, focus timer, sleep calculator, emergency fund calculator, **Shorts Maker** (`shorts-maker.html`) and **Facebook Page Auto Post** (`facebook-auto-post.html`). Most run fully in the browser with nothing stored or sent. Shorts Maker runs Whisper (Transformers.js) and ffmpeg.wasm (vendored in `tools/vendor/ffmpeg/`) in the browser, so videos are never uploaded. Facebook Page Auto Post uses the Cloudflare Worker in `backend/`. |
| `data-deletion.html` | Data deletion instructions for Facebook Page Auto Post (linked from the Privacy Policy, Terms, the tool page and the Meta app settings). |
| `assets/fonts/Lato-Black.ttf` | Caption font burned into exported shorts. |
| `backend/` | Cloudflare Worker backend for Facebook Page Auto Post: `src/worker.js`, `schema.sql`, `wrangler.toml`, `README.md` (setup), `COSTS.md` (costs before building), `META_APP_REVIEW.md` (step-by-step Meta review help) and `scripts/smoke-test.mjs`. Set the deployed Worker URL in `apexdaily-config.js` as `window.APEX_FB_API_URL`. |
| `ads.txt` | AdSense `ads.txt` line. Replace the `pub-...` ID with yours if it is different. |
| `robots.txt`, `sitemap.xml` | SEO files that point to `https://apexdaily.work/`. `robots.txt` allows all pages and names the sitemap. `sitemap.xml` is built by `scripts/generate-sitemap.mjs`. |
| `sitemap.html` | Human-readable sitemap page. The article list is read live from `posts.json`. Linked from the footer of every page. |
| `scripts/generate-sitemap.mjs` | Small Node script with no dependencies. Rebuilds `sitemap.xml` from the static page list and `posts.json`. |
| `scripts/add-goatcounter.mjs` | Adds the GoatCounter visitor counter snippet just before `</body>` on every public HTML page (root, `tools/`, `posts/`). Safe to run again: pages that already have it are skipped. Skips `google*.html` verification files. |
| `feed.xml` | RSS 2.0 feed of all posts, built from `posts.json`. Linked from every page with `<link rel="alternate">` and from `subscribe.html`. Rebuild it when you add a post (or regenerate with a small script). |
| `404.html` | Not-found page used by GitHub Pages. Links back to the home page, tools, community and contact. |
| `how-it-works.html` | How-it-works page for the free tools and the planned social media tools (not live yet). Linked from the footer of every page and from the home page and tools hub. |
| `trending.json` | Hand-picked list of article slugs for the home page "Trending now" section and the article sidebar. Order in the file is the order shown. |
| `assets/downloads/weekly-planning-checklist.txt` | The free file behind the "Free download" block on every article. Replace the file or the block to offer a different download. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. Keep it. |

All counts on the site (the stats bar, the "N articles" pills in Browse by topic, "Showing all N articles", and the footer lists) are read from `posts.json`. To change a count, add or remove a post entry there. No page hardcodes a count.

All internal links and asset paths are relative. The site is served from `https://apexdaily.work/`.

## Phase 1 blocks (share, author, download, sponsored, trending)

Every article in `posts/` and the `post.html` template carry these blocks after the tags row, inside `.post-main`:

- **Share buttons** for Facebook, X, LinkedIn and WhatsApp, plus **Copy link**. The static posts have the share links written into the HTML, so they work even with JavaScript off. The Copy link button uses `script.js` (with a fallback that shows the link if the clipboard is blocked).
- **Author box** for ApexDaily Editors.
- **Free download block** pointing at `assets/downloads/weekly-planning-checklist.txt` (the `download` attribute saves the file instead of opening it).
- **Sponsored banner slot**, clearly labelled `Sponsored`. The current text is a real placeholder asking for a sponsor. To fill it, replace the paragraph inside `<aside class="sponsored-slot">` with your sponsor text and link, and keep the `Sponsored` label. Do the same on `index.html` if you want it there too.
- **Trending card** in the sidebar (filled from `trending.json`) and the **Trending now** section on the home page, also filled from `trending.json`.

### Pick the Trending list by hand

Edit `trending.json` and put the article slugs in the order you want, for example:

```json
["cut-forgotten-subscriptions", "90-minute-focus-block", "two-minute-rule"]
```

A slug is the file name in `posts/` without `.html`. Unknown slugs are skipped. The list shows no made-up view counts; it is simply your hand-picked order. The home page heading says "Hand-picked by the editors" so readers know.

### New articles

Copy any existing article as before. It already has the Phase 1 blocks, the footer link and the version numbers. Change the canonical URL, the Open Graph URLs, the share links and the `data-share-url` on the Copy link button to the new article address. `post.html` fills its share links from the canonical URL, so the template needs no change.

### How it works page

`how-it-works.html` explains the free tools and the new social media tools. Those social tools are not live yet; the page says so. Update it when a phase goes live. The footer of every page links to it.

Privacy Policy and Terms of Use were updated for Phase 1: share buttons are plain links and only contact the platform after you click, Copy link stays in your browser, and the Sponsored slot is labelled.

## New tools and tools menu

`scripts/add-new-tools.mjs` adds the Shorts Maker and Facebook Page Auto Post links to the Tools menu, the mobile drawer and the footer of every HTML page. It is safe to run again (existing links are skipped). After adding a tool page, add it to `STATIC` in `scripts/generate-sitemap.mjs`, add its `tools.*` keys to every `i18n/*.json`, then run `node scripts/generate-sitemap.mjs`.

## Add a new post

1. Copy an existing file in `posts/`, for example `posts/phone-backup-without-subscription.html`, and rename it to `posts/my-new-post.html` (use lowercase words with hyphens as the `slug`).
2. Edit the copied file:
   - `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:url`, `article:published_time`, `article:section` and the JSON-LD block.
   - The breadcrumb, the `<span class="badge">`, the `<h1>`, the date, the read time and the article inside `<div class="post-body">`.
   - The tags and the related posts cards at the bottom.
3. Add one entry at the top of `posts.json` (newest first):

   ```json
   {
     "slug": "my-new-post",
     "title": "My New Post Title",
     "date": "2026-12-21",
     "category": "Productivity",
     "author": "ApexDaily Editors",
     "excerpt": "One or two sentences that sum up the article. This shows on the card and in search results.",
     "readTime": "5 min read",
     "tags": ["tag one", "tag two"],
     "file": "posts/my-new-post.html"
   }
   ```

4. Run `node scripts/generate-sitemap.mjs` to rebuild `sitemap.xml` from `posts.json`. The new article then appears in the sitemap. `sitemap.html` reads `posts.json` directly, so it updates on its own.
5. Add the new post to `feed.xml` (or rebuild the feed from `posts.json`).
6. Commit and push (see below).

The homepage featured card always shows the first post in `posts.json`, so put the latest post first. Categories are free text: a new category name creates a new filter pill and a new badge colour. To give it its own colour, add `data-cat` rules in `styles.css` and an entry in `CATEGORY_COLORS` / `CATEGORY_ICONS` in `script.js`.

## Sitemap

`sitemap.xml` lists every live page: the home page, tools, legal pages, `sitemap.html` and one URL per entry in `posts.json` (as `posts/<slug>.html`). It skips `404.html`, the `post.html` template and the three redirect pages in `posts/`.

Whenever you add, rename or remove an article in `posts.json`, run this from the repository root:

```bash
node scripts/generate-sitemap.mjs
```

The script uses the `date` in `posts.json` for each article and the last git commit date for the other pages. `robots.txt`, the footer "Sitemap" link and `sitemap.html` need no change.

Base URL: the site uses https://apexdaily.work/. It is set as BASE at the top of scripts/generate-sitemap.mjs.

## Visitor analytics (GoatCounter)

Every public HTML page has this snippet once, just before `</body>`:

```html
<script data-goatcounter="https://apexdaily.goatcounter.com/count"
        async src="//gc.zgo.at/count.js"></script>
```

It counts page views for `apexdaily.goatcounter.com` (no cookies, no IP addresses stored; see the Privacy Policy). When you add a page, copy an existing page or run `node scripts/add-goatcounter.mjs` after adding it. The script skips `google*.html` verification files. The site has no Content Security Policy, so nothing blocks the script.

## Ads (Google AdSense)

`post.html` and every file in `posts/` are wired to your AdSense publisher ID `pub-5783852883880667` through `ads.js`.

- **`ads.txt`** (site root) holds the matching record: `google.com, pub-5783852883880667, DIRECT, f08c47fec0942fa0`. Google checks this file at `https://apexdaily.work/ads.txt`.
- **`ads.js`** asks for consent first. On a first visit, a notice at the bottom of the page offers **Accept ads** or **Decline, necessary only**. The AdSense script (`adsbygoogle.js?client=ca-pub-5783852883880667`) loads only after **Accept ads**. The choice is saved in the browser (`localStorage` key `apexdaily-ads-consent`). Visitors can change it any time with the **Ad settings** button in the footer.
- **Ad unit code.** Every ad box (`top-banner`, `in-content`, `sidebar`, `bottom` on `post.html` and `posts/*.html`, plus `home-bottom` on `index.html`) already holds the AdSense unit code with your publisher ID: `<ins class="adsbygoogle" data-ad-client="ca-pub-5783852883880667" data-ad-format="auto" data-full-width-responsive="true">`. `ads.js` loads the AdSense script after consent and pushes each unit.
- **Numeric unit IDs.** An AdSense ad unit also needs its numeric `data-ad-slot` from your account. In AdSense, open **Ads > By ad unit > Display ads**, create a responsive unit, and copy the number into the matching entry in `AD_UNITS` at the top of `ads.js` (or set `data-ad-slot="..."` on the `<ins>` in the HTML). A slot with no numeric ID stays hidden and sends no invalid request to Google.
- **Adsterra banners.** Each slot can show an Adsterra banner instead of AdSense. In `ads.js`, paste the banner key into the matching entry of `ADSTERRA_BANNERS` (`top-banner`, `in-content`, `sidebar`, `bottom`, `home-bottom`) and set `width` and `height` to the banner size from the Adsterra code (for example `728` x `90`, or `300` x `250`). A key replaces the AdSense unit in that slot; the Adsterra banner loads only after consent and shrinks to fit small screens.
- **Auto ads.** With Auto ads turned on in AdSense (**Ads > By site**), the consent-gated publisher script is enough on its own. Ads then show after approval without any unit IDs.
- **Custom code.** To use other ad code instead of AdSense, replace the `<ins>` inside the matching `<div class="ad-box ...">` and remove that slot from `AD_UNITS`.

Google requires a certified consent management platform (CMP) for ads shown to visitors in the EEA and UK. The built-in notice stops ad scripts until consent is given; for EEA/UK traffic, also turn on a Google-certified consent message in AdSense (**Privacy & messaging**).

## Analytics (Google Tag Manager)

Every page loads Google Tag Manager container `GTM-WRWJLS34` through `consent.js` in the `<head>`. The container holds Google Analytics 4 (`G-6V4MSKTC44`).

- `consent.js` uses advanced Consent Mode. It sets the Consent Mode defaults in the data layer before GTM loads: denied for visitors in the EEA, the UK and Switzerland (region list in the file), granted for everyone else. GTM then loads on every page. For EEA/UK/CH visitors the Google tags set no cookies until the visitor accepts in Google's consent message, and send only cookieless pings.
- `consent.js` reads the visitor's choice from the consent message through the IAB TCF API (`__tcfapi`) and sends the consent update itself: TCF purpose 1 covers `analytics_storage` and `ad_storage`; purposes 1 and 7 (measure ad performance, legitimate interest by default) cover `ad_user_data`; purposes 3 and 4 (create and select personalized ads) cover `ad_personalization`. If the consent message is blocked, the denied region defaults stay in place.
- Do not paste the standard inline GTM snippet or the GTM `<noscript>` iframe into a page. `consent.js` loads GTM itself, after the defaults; the `<noscript>` iframe would skip them. Put `<script src="./consent.js"></script>` in the head instead (use `../consent.js` in `posts/` and `tools/`).
- The site does not depend on the optional Consent Mode switches in AdSense (Privacy & messaging > European regulations > Settings). `consent.js` sends the analytics consent update from the consent message itself.
- When you add a tag to the GTM container, check that it is a Google tag that respects Consent Mode, or add a consent check in the tag's Advanced > Consent Settings.

## Header, tools, community and subscribe

The header, drawer and footer are the same on every page. The teal pill header holds Community, a Tools dropdown, Guides, Blog, FAQ and a More dropdown (About, Contact, Privacy Policy, Terms of Use) on the left, and a Free badge, Subscribe and the Start reading button on the right. On small screens everything moves into the hamburger drawer, where Tools is an expandable group. The footer links About, Community, Contact, Subscribe, How it works, Privacy Policy and Terms of Use on every page. All dropdowns share one script (`.nav-dropdown`), with hover, click and keyboard support.

Free tools live in `tools/` and run fully in the browser with plain JavaScript. Results stay in memory and are not saved.

Setup notes:

- **Comments (`community.html`).** Enabled through giscus for `burrell001-max/ApexDaily`, category `Announcements`. GitHub Discussions must stay on and the giscus app must stay installed on the repository, or the comment box stops loading.
- **Newsletter and follow (`subscribe.html`).** There is no email newsletter and no email form. The page explains how to follow new guides with the RSS feed `feed.xml` or the Community page. If you add a newsletter provider later, update `subscribe.html`, `privacy.html` and the FAQ answer on `index.html` together so they stay accurate.
- **Contact.** The main contact is `info@apexdaily.work` (mailto link), listed in `contact.html`, `about.html`, `privacy.html`, `terms.html`, the home page FAQ and the Organization JSON-LD on `index.html`. GitHub Discussions (`https://github.com/burrell001-max/ApexDaily/discussions`) stays as a second option. If you change the address, update those places together.
- **Older duplicate guides.** The URLs `posts/plan-your-week-15-minutes.html`, `posts/declutter-one-room-weekend.html` and `posts/desk-stretches.html` are now small redirect pages (`noindex`) that send readers to the newer guides. They are not in `posts.json` or `sitemap.xml`.

## Theme (Auto, Light, Dark)

The header has a round theme button (half circle = Auto, sun = Light, moon = Dark). Click it to cycle Auto, Light and Dark. On mobile the same choice is in the hamburger drawer as a "Theme" row with three buttons. The choice is saved in the browser (`localStorage` key `apexdaily-theme`). **Auto** follows the device setting (`prefers-color-scheme`), the same as before the button existed. **Light** and **Dark** override the device setting.

`theme.js` runs in `<head>` before `styles.css`, so the saved theme shows with no flash. It sets `data-theme="light"` or `data-theme="dark"` and `data-theme-mode` on `<html>`, and it sets both `theme-color` tags to the `content` colour for the theme on screen. In `styles.css` the dark palette lives under `html[data-theme="dark"]`, not inside a media query, so keep that pattern when you add dark rules. A new page needs the two `theme-color` meta tags, `<script src="theme.js"></script>` before `styles.css`, the header theme button and the drawer Theme row (copy them from any page).

## Languages

The header has a language pill (globe + code + chevron) that opens a 2-column menu. On mobile the same choice sits in the hamburger drawer as a "Language" row. The choice is saved in the browser (`localStorage` key `apexdaily-lang`) and applied on every page: the script sets `<html lang>` and `<html dir>` (Arabic is right-to-left), loads the matching `i18n/<code>.json`, and fills every element with a `data-i18n` key. Missing keys fall back to English.

To add a language:

1. Copy `i18n/en.json` to `i18n/<code>.json` and translate the values. Keep the keys unchanged.
2. Add one line to the `LANGUAGES` array at the top of `script.js`: `{ code: "xx", name: "Native name", dir: "ltr" }` (use `"rtl"` for right-to-left languages).
3. No HTML changes are needed. The menu and drawer list are built from the array.

UI strings live in the translation files. Article text and longer page copy stay in English. The cookie notice (`ads.js`) uses the same `data-i18n` keys, so it translates too.

## Deploy to GitHub Pages

The repository is already connected to `https://github.com/burrell001-max/ApexDaily` (branch `main`):

```bash
git add -A
git commit -m "Update site"
git push origin main
```

In the GitHub repository, open **Settings > Pages** and set **Source** to **Deploy from a branch**, branch `main`, folder `/ (root)`.

- The site is served from the custom domain https://apexdaily.work/.
- Keep a CNAME file containing apexdaily.work in the root of the published branch.
- In **Settings > Pages > Custom domain**, the field should read apexdaily.work. Tick **Enforce HTTPS** once it is available.

The site also runs locally: open `index.html` directly in a browser, or serve the folder with `python -m http.server 8080` (use a local server so `fetch("posts.json")` works in every browser).

## Logo pack files in this repository

Root files `Logo.tsx`, `metadata-snippet.tsx`, `theme.css`, `logo-*.webp`, `logo-1024.png`, `icon.png`, `favicon-source.png` and `tools.ts` are uploads for other projects. The blog pages do not use them. `opengraph-image.png` is the share image used by the pages (`og:image`).

The icon files `favicon.ico`, `favicon.svg` and `apple-touch-icon.png` are used by the HTML pages (`<link rel="icon">` and `<link rel="apple-touch-icon">`). Keep them in the root.
