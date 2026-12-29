# ApexDaily — Facebook Page Auto Post backend

Cloudflare Worker + D1 + R2 + Cron Triggers. The site stays on GitHub Pages. The Worker holds all secret keys, stores the data and publishes the posts.

- Page (Cloudflare Pages): `https://app.apexdaily.work/tools/facebook-auto-post.html`
- Old page (GitHub Pages, redirects to the app): `https://apexdaily.work/tools/facebook-auto-post.html`
- Worker code: `backend/src/worker.js` (plain JavaScript, no npm packages)
- Schema: `backend/schema.sql`
- Costs: see [COSTS.md](COSTS.md)
- Meta App Review steps: see [META_APP_REVIEW.md](META_APP_REVIEW.md)

## What it does

- Email + password account (PBKDF2-SHA256, 100,000 rounds). Sessions use random Bearer tokens.
- Official Facebook Login with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` and `business_management` (to list Pages that sit in a business portfolio). No Facebook password is ever asked for.
- Facebook user and Page access tokens are encrypted with AES-256-GCM (`ENCRYPTION_KEY` lives only in Worker secrets).
- 4 post types: text, photo, video and link.
- Post now, save a draft, or schedule up to 183 days (about 6 months) ahead.
- Gemini AI writer: topic, tone, language and time per Page. Writes one draft per day. Drafts wait for approval unless auto-publish is on.
- Queue and history: edit, delete, retry, and the reason why a post failed.
- Reconnect notice when a token expired or expires within 7 days.
- Disconnect a Page (deletes its posts, AI settings and media) or delete the whole account and data.
- Limits per account: 3 Pages, 10 posts/day, 150 posts/month, 5 AI drafts/day, photo ≤ 10 MB, video ≤ 50 MB, text ≤ 5,000 characters.

## Deploy in 10 steps

Prerequisites: Node 20+, a Cloudflare account (free plan is enough), a Meta developer account with an app for this site, a Google AI Studio API key for Gemini.

```bash
cd backend
npm install -g wrangler        # or use: npx wrangler ...
wrangler login
```

1. **Create the D1 database**
   ```bash
   wrangler d1 create apexdaily-facebook
   ```
   Copy the `database_id` into `wrangler.toml` (`REPLACE_WITH_YOUR_D1_DATABASE_ID`).

2. **Create the R2 bucket**
   ```bash
   wrangler r2 bucket create apexdaily-facebook-media
   ```

3. **Apply the schema**
   ```bash
   wrangler d1 execute apexdaily-facebook --remote --file=schema.sql
   ```

4. **Deploy once to get your Worker URL**
   ```bash
   wrangler deploy
   ```
   Note the URL, for example `https://apexdaily-facebook-auto-post.YOUR-SUBDOMAIN.workers.dev`. Put it into `wrangler.toml` as `WORKER_URL` (used for media links in scheduled posts) and deploy again.

5. **Set the secrets** (never put them in the page or in git)
   ```bash
   # 32 random bytes, base64
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # ENCRYPTION_KEY
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # SESSION_SECRET

   wrangler secret put ENCRYPTION_KEY
   wrangler secret put SESSION_SECRET
   wrangler secret put FACEBOOK_APP_ID
   wrangler secret put FACEBOOK_APP_SECRET
   wrangler secret put FACEBOOK_CONFIG_ID   # only for Facebook Login for Business
   wrangler secret put GEMINI_API_KEY
   ```

   **Facebook Login for Business apps** need a configuration ID (`config_id`). In the Meta app dashboard open **Facebook Login for Business > Configurations**, press **Create configuration**, choose **User access token**, select your Pages and add the permissions `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` and `business_management`. Copy the configuration ID and set it with `wrangler secret put FACEBOOK_CONFIG_ID`. When this secret is set, the login dialog sends `config_id` instead of `scope`. Without it, the Worker falls back to classic `scope` login.

6. **Set the Facebook redirect URI** in `wrangler.toml`:
   ```toml
   FACEBOOK_REDIRECT_URI = "https://apexdaily-facebook-auto-post.YOUR-SUBDOMAIN.workers.dev/api/facebook/callback"
   ```
   Add the same URL to your Meta app: **Facebook Login > Settings > Valid OAuth Redirect URIs**.

7. **Frontend config.** In `apexdaily-blog/apexdaily-config.js` set:
   ```js
   window.APEX_FB_API_URL = "https://apexdaily-facebook-auto-post.YOUR-SUBDOMAIN.workers.dev";
   ```
   Commit and push that one-line change to GitHub Pages.

8. **Check the Worker**
   ```bash
   curl https://apexdaily-facebook-auto-post.YOUR-SUBDOMAIN.workers.dev/api/health
   # {"ok":true,...}
   ```

9. **Test with your own Page first** (while the Meta app is in Development mode, admins and testers can use it without App Review):
   - Open `https://apexdaily.work/tools/facebook-auto-post.html`.
   - Create an account, press **Connect Facebook**, pick your Page, press **Connect this Page**.
   - Post a text post now. Then schedule one 2 minutes ahead and confirm the Cron Trigger sends it.
   - Upload a photo post and a link post.
   - Add an AI topic and press **Write a draft now**. Edit it and approve it.
   - Check the Facebook Page to confirm every post appears.
   - Press **Disconnect** and then **Delete account and data** to confirm cleanup.

10. **Go live** after Meta App Review is approved (see [META_APP_REVIEW.md](META_APP_REVIEW.md)). Switch the Meta app from Development to Live.

## Local development

```bash
cd backend
wrangler d1 execute apexdaily-facebook --local --file=schema.sql
wrangler dev
```

## Front end on Cloudflare Pages (app.apexdaily.work)

The tool page moves from GitHub Pages (`apexdaily.work/tools/facebook-auto-post.html`) to Cloudflare Pages at `app.apexdaily.work`. The blog stays on GitHub Pages.

1. Create a Pages project `apexdaily-app` from this repo. Build command: `node scripts/build-app.mjs`. Output directory: `dist-app`.
2. The script copies the tool page and the assets it loads into `dist-app/`. It sets the canonical URL to the app address and rewrites the blog links on the copied page to `https://apexdaily.work/...`.
3. In your DNS at Porkbun, add a CNAME record: host `app`, value `apexdaily-app.pages.dev`. Then add the custom domain `app.apexdaily.work` in the Pages project.
4. `FRONTEND_ORIGIN` in `wrangler.toml` holds the allowed origins. During the move it lists both: `https://app.apexdaily.work,https://apexdaily.work`. The first entry is where Facebook login returns. After the move, keep only `https://app.apexdaily.work`.
5. Meta app: add `app.apexdaily.work` to **App settings > Basic > App domains**. The redirect URI and the Login for Business configuration do not change.
6. Users must sign in again on the new address. Their Pages, posts, schedule and AI settings stay on the server.

Use `http://localhost:8787` as `APEX_FB_API_URL` while developing. Facebook Login needs an HTTPS redirect URI that matches the one in the Meta app, so use a tunnel (for example `cloudflared tunnel`) or test the deploy preview.

## API summary

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Account and session |
| GET | `/api/me` | User, Pages, limits, usage, real "posts sent" count |
| POST | `/api/account/delete` | Delete account and all data (`{ "confirm": "DELETE" }`) |
| POST | `/api/facebook/start` | Returns the official Facebook Login URL |
| GET | `/api/facebook/callback` | OAuth callback from Facebook |
| GET | `/api/facebook/pages` | Your Facebook Pages that our app can connect |
| POST | `/api/pages` | Connect a Page (`fb_page_id`) |
| POST | `/api/pages/:id/refresh` | Refresh a Page token / clear reconnect notice |
| DELETE | `/api/pages/:id` | Disconnect a Page and delete its data |
| POST | `/api/media?kind=photo\|video&page_id=` | Upload media to R2 (raw body) |
| GET | `/media/:key?exp=&sig=` | Signed media link that Facebook can fetch |
| GET, POST | `/api/posts` | List posts (`?status=queue\|history`) / create a post |
| PATCH, DELETE | `/api/posts/:id` | Edit (text, link, media, schedule, draft) / delete |
| POST | `/api/posts/:id/retry` | Retry a failed post |
| GET, PUT | `/api/ai?page_id=` | Read / save AI writer settings |
| POST | `/api/ai/draft` | Write a draft now |

## Smoke test

With a deployed Worker (no Facebook needed for the first parts):

```bash
cp .env.example .env      # put API_URL=https://your-worker.workers.dev
node --env-file=.env scripts/smoke-test.mjs
```

It registers a throwaway account, checks sign-in, limits, validation errors, AI settings, draft create/edit/delete and account deletion (only set `TEST_AI=1` if you want to spend one Gemini draft).

## Security notes

- `ENCRYPTION_KEY` and `SESSION_SECRET` are Worker secrets. They never go to the browser.
- Passwords are hashed with PBKDF2-SHA256 (100,000 rounds, per-user salt; the Cloudflare Workers maximum).
- Tokens are encrypted with AES-256-GCM. The client never receives a Facebook token.
- CORS allows only `FRONTEND_ORIGIN`.
- Media links are signed with HMAC-SHA256 and expire after 7 days.
- The Worker checks ownership of every Page, post, AI setting and media file on each request.
