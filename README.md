# ApexDaily Blog

Static blog for **burrell001-max.github.io/ApexDaily**, built for GitHub Pages. No backend, no build step, no dependencies. Every page is plain HTML, CSS and JavaScript.

## Files

| Path | What it does |
| --- | --- |
| `index.html` | Homepage. Loads `posts.json` and fills the stats bar, feature spotlight, latest grid (search + category filter), topic groups, FAQ and footer lists. |
| `post.html` | Reusable article template (`post.html?slug=<slug>`). Loads `posts.json` and the matching file in `posts/`. |
| `posts/` | One complete HTML file per article. These are the pages Google indexes. |
| `posts.json` | The list of posts: `slug`, `title`, `date`, `category`, `author`, `excerpt`, `readTime`, `tags`, `file`. |
| `styles.css` | The only stylesheet. Mobile-first, cream and gold theme, Nunito from Google Fonts. |
| `script.js` | Menu, Categories dropdown, homepage sections, FAQ accordion, back-to-top, `post.html` template. |
| `assets/logo.png` | Apex Warrior gold emblem. Used in the header, featured card, favicon and `og:image`. |
| `about.html`, `privacy.html`, `contact.html`, `terms.html` | Compliance pages for ad network review. |
| `ads.txt` | AdSense `ads.txt` line. Replace the `pub-...` ID with yours if it is different. |
| `robots.txt`, `sitemap.xml` | SEO files that point to `https://burrell001-max.github.io/ApexDaily/`. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. Keep it. |

All internal links and asset paths are relative. The site is served from the project path `https://burrell001-max.github.io/ApexDaily/`.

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

4. Add the new URL to `sitemap.xml`.
5. Commit and push (see below).

The homepage featured card always shows the first post in `posts.json`, so put the latest post first. Categories are free text: a new category name creates a new filter pill and a new badge colour. To give it its own colour, add `data-cat` rules in `styles.css` and an entry in `CATEGORY_COLORS` / `CATEGORY_ICONS` in `script.js`.

## Ads (Google AdSense)

`post.html` and every file in `posts/` are wired to your AdSense publisher ID `pub-5783852883880667` through `ads.js`.

- **`ads.txt`** (site root) holds the matching record: `google.com, pub-5783852883880667, DIRECT, f08c47fec0942fa0`. Google checks this file at `https://burrell001-max.github.io/ApexDaily/ads.txt`.
- **`ads.js`** asks for consent first. On a first visit, a notice at the bottom of the page offers **Accept ads** or **Decline, necessary only**. The AdSense script (`adsbygoogle.js?client=ca-pub-5783852883880667`) loads only after **Accept ads**. The choice is saved in the browser (`localStorage` key `apexdaily-ads-consent`). Visitors can change it any time with the **Ad settings** button in the footer.
- **Ad unit code.** Every ad box (`top-banner`, `in-content`, `sidebar`, `bottom` on `post.html` and `posts/*.html`, plus `home-bottom` on `index.html`) already holds the AdSense unit code with your publisher ID: `<ins class="adsbygoogle" data-ad-client="ca-pub-5783852883880667" data-ad-format="auto" data-full-width-responsive="true">`. `ads.js` loads the AdSense script after consent and pushes each unit.
- **Numeric unit IDs.** An AdSense ad unit also needs its numeric `data-ad-slot` from your account. In AdSense, open **Ads > By ad unit > Display ads**, create a responsive unit, and copy the number into the matching entry in `AD_UNITS` at the top of `ads.js` (or set `data-ad-slot="..."` on the `<ins>` in the HTML). A slot with no numeric ID stays hidden and sends no invalid request to Google.
- **Adsterra banners.** Each slot can show an Adsterra banner instead of AdSense. In `ads.js`, paste the banner key into the matching entry of `ADSTERRA_BANNERS` (`top-banner`, `in-content`, `sidebar`, `bottom`, `home-bottom`) and set `width` and `height` to the banner size from the Adsterra code (for example `728` x `90`, or `300` x `250`). A key replaces the AdSense unit in that slot; the Adsterra banner loads only after consent and shrinks to fit small screens.
- **Auto ads.** With Auto ads turned on in AdSense (**Ads > By site**), the consent-gated publisher script is enough on its own. Ads then show after approval without any unit IDs.
- **Custom code.** To use other ad code instead of AdSense, replace the `<ins>` inside the matching `<div class="ad-box ...">` and remove that slot from `AD_UNITS`.

Google requires a certified consent management platform (CMP) for ads shown to visitors in the EEA and UK. The built-in notice stops ad scripts until consent is given; for EEA/UK traffic, also turn on a Google-certified consent message in AdSense (**Privacy & messaging**).

## Deploy to GitHub Pages

The repository is already connected to `https://github.com/burrell001-max/ApexDaily` (branch `main`):

```bash
git add -A
git commit -m "Update site"
git push origin main
```

In the GitHub repository, open **Settings > Pages** and set **Source** to **Deploy from a branch**, branch `main`, folder `/ (root)`.

- The site uses the default GitHub Pages address `https://burrell001-max.github.io/ApexDaily/`. Do not add a `CNAME` file unless you connect a custom domain later.
- In **Settings > Pages > Custom domain**, leave the field empty. Tick **Enforce HTTPS** once it is available.

The site also runs locally: open `index.html` directly in a browser, or serve the folder with `python -m http.server 8080` (use a local server so `fetch("posts.json")` works in every browser).

## Logo pack files in this repository

Root files `Logo.tsx`, `metadata-snippet.tsx`, `theme.css`, `logo-*.webp`, `logo-1024.png`, `icon.png`, `apple-touch-icon.png`, `opengraph-image.png`, `favicon.ico`, `favicon-source.png` and `tools.ts` are uploads for other projects. The blog pages do not use them.
