# ApexDaily Blog

Static blog for **apexdaily.xyz**. No backend, no build step, no dependencies. Everything is plain HTML, CSS, JavaScript and one JSON file, so it runs on GitHub Pages, Cloudflare Pages, Netlify or any static host.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Home page. Reads `posts.json`, shows the card grid, category pills and search box. |
| `post.html` | Post template. Opens with `post.html?slug=<slug>`, loads the article from `posts/<file>`, shows breadcrumbs, related posts and four ad slots. |
| `posts.json` | List of posts. Each entry has `slug`, `title`, `date`, `category`, `author`, `excerpt`, `readTime`, `tags` and `file`. |
| `posts/` | One complete HTML file per post. Each file also works on its own. |
| `styles.css` | All styles for the site. |
| `script.js` | Mobile menu, post loading, category filter and search. |
| `about.html`, `privacy.html`, `contact.html` | Compliance pages for ad networks. |
| `ads.txt` | Add your ad network line here. |
| `robots.txt`, `sitemap.xml` | SEO files for `apexdaily.xyz`. |
| `CNAME`, `.nojekyll` | Custom domain and GitHub Pages settings. |

## Add a new post

1. Copy one file in `posts/`, for example `posts/90-minute-focus-block.html`, and rename it, for example `posts/my-new-post.html`.
2. Edit the `<title>`, meta description, Open Graph tags and JSON-LD at the top. The visible article goes inside `<div class="post-body"> ... </div>`.
3. Open `posts.json` and add one entry at the top of the list:

```json
{
  "slug": "my-new-post",
  "title": "My New Post Title",
  "date": "2026-12-21",
  "category": "Productivity",
  "author": "ApexDaily Editors",
  "excerpt": "One or two sentences that make people want to read it.",
  "readTime": "5 min read",
  "tags": ["tag one", "tag two"],
  "file": "my-new-post.html"
}
```

4. Add the post URL to `sitemap.xml`:

```xml
<url>
  <loc>https://apexdaily.xyz/post.html?slug=my-new-post</loc>
  <lastmod>2026-12-21</lastmod>
  <priority>0.8</priority>
</url>
```

That is all. The home page, category pills, search and related posts update by themselves.

Notes:
- `slug` must be unique and lowercase with hyphens. `file` is the file name inside `posts/`.
- A new category appears as a new filter pill as soon as a post uses it.

## Add ad code

`post.html` has four empty ad boxes, all outside the article body:

1. Top banner (`data-ad-slot="top-banner"`), below the header.
2. In-content break (`data-ad-slot="in-content"`), after the article and tags.
3. Sidebar unit (`data-ad-slot="sidebar"`), 300x250.
4. Bottom unit (`data-ad-slot="bottom"`), below related posts.

Paste your AdSense or Adsterra code inside the matching `<div class="ad-box ...">`. Box sizes live in `styles.css` under `.ad-box--leaderboard`, `.ad-box--inline` and `.ad-box--rect`. Remove the dashed border in `.ad-box` once real ads are live, if you prefer.

Put your publisher line in `ads.txt` and remove the example comments.

## Test locally

Browsers block `fetch()` on `file://` pages, so open the site through a small local server:

```bash
cd apexdaily-blog
python -m http.server 8000
```

Then open http://127.0.0.1:8000/ in your browser. A doubled-click open of `index.html` will show the "Posts could not be loaded" message instead of the cards, which is expected.

## Deploy to GitHub Pages

### Option A: this folder is its own repository (custom domain at the root)

1. Create a new repository on GitHub, for example `apexdaily-blog`.
2. Push this folder to the `main` branch:

```bash
cd apexdaily-blog
git init
git add .
git commit -m "Launch ApexDaily Blog"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/apexdaily-blog.git
git push -u origin main
```

3. On GitHub open **Settings > Pages**. Under **Build and deployment** pick **Deploy from a branch**, branch `main`, folder `/ (root)`, then Save.
4. In **Settings > Pages > Custom domain** enter `apexdaily.xyz` and Save. The `CNAME` file in this folder already holds the domain.
5. At your domain registrar add these DNS records for the apex domain:
   - `A` record to `185.199.108.153`
   - `A` record to `185.199.109.153`
   - `A` record to `185.199.110.153`
   - `A` record to `185.199.111.153`
   - Optional: `CNAME` record for `www` to `YOUR-USERNAME.github.io`
6. Wait for DNS to update, then tick **Enforce HTTPS**.

### Option B: this folder is a subfolder of an existing repository

Push the folder as is and use `https://YOUR-USERNAME.github.io/repo-name/apexdaily-blog/`. Every link in the site is relative, so it works from a subfolder too. In that case delete `CNAME` from the folder (one `CNAME` per repository) and update the canonical and Open Graph URLs from `https://apexdaily.xyz/...` to your GitHub Pages address.

## SEO checklist after launch

- Add the site to Google Search Console and submit `https://apexdaily.xyz/sitemap.xml`.
- Check the Open Graph tags with a sharing debugger.
- Keep every meta description between about 120 and 160 characters.
- Submit your site to AdSense or Adsterra after the compliance pages are live and the domain is verified.
