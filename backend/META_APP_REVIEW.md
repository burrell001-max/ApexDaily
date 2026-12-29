# Meta App Review — step-by-step help

This is the checklist for getting the ApexDaily Facebook Page Auto Post app reviewed and switched to Live so any Facebook user can connect their Page. App Review is free. While the app is in **Development** mode, admins, developers and testers of the Meta app can use it with their own Pages, so do the full test on your own Page first.

## 0. Before you start

Make sure these are live and reachable:

- `https://app.apexdaily.work/tools/facebook-auto-post.html` (the page that uses Facebook Login; the old `apexdaily.work` page redirects here). Add `app.apexdaily.work` to **App settings > Basic > App domains**.
- `https://apexdaily.work/privacy.html` (Privacy Policy — includes a Facebook Page Auto Post section)
- `https://apexdaily.work/terms.html` (Terms of Use — includes Facebook Page Auto Post rules)
- `https://apexdaily.work/data-deletion.html` (Data Deletion Instructions — required by Meta)
- Your deployed Worker with `FACEBOOK_REDIRECT_URI` set, for example:
  `https://apexdaily-facebook-auto-post.YOUR-SUBDOMAIN.workers.dev/api/facebook/callback`
- A Facebook **Business** account (Meta now requires a Business portfolio to complete some app setups) and a Facebook Page you manage.

## 1. Create the Meta app

1. Go to <https://developers.facebook.com/apps> and press **Create app**.
2. App type: **Other** → **Business** (or "Business" as the use case). Give it a name such as `ApexDaily Page Auto Post` and choose your Business portfolio.
3. In **App settings > Basic**, fill in:
   - **App domains:** `apexdaily.work`
   - **Privacy Policy URL:** `https://apexdaily.work/privacy.html`
   - **Terms of Service URL:** `https://apexdaily.work/terms.html`
   - **User data deletion instructions URL:** `https://apexdaily.work/data-deletion.html`
   - **Category:** choose the closest one (for example "Productivity" or "Business and industry")
   - Upload the app icon (use `logo-1024.png`; Meta requires exactly 1024 x 1024) and add a Contact email (`info@apexdaily.work`).
4. Copy the **App ID** and **App Secret** into Worker secrets:

   ```bash
   wrangler secret put FACEBOOK_APP_ID
   wrangler secret put FACEBOOK_APP_SECRET
   ```

   Never put the App Secret in the page or in git.

## 2. Add Facebook Login

1. In the app dashboard choose **Add product** → **Facebook Login** → **Set up**.
2. Open **Facebook Login > Settings**:
   - **Valid OAuth Redirect URIs:** add your Worker callback URL exactly:
     `https://apexdaily-facebook-auto-post.YOUR-SUBDOMAIN.workers.dev/api/facebook/callback`
   - **Client OAuth Login:** On
   - **Web OAuth Login:** On
   - **Enforce HTTPS:** On
   - **Use Strict Mode for Redirect URIs:** On
   - **Embedded Browser OAuth Login:** Off (we use a full redirect)
3. The **JavaScript SDK** is not needed: the Worker builds the official login URL itself and redirects to `www.facebook.com/v23.0/dialog/oauth`.
4. If you use **Facebook Login for Business**: create a configuration under **Facebook Login for Business > Configurations** with **User access token** and the permissions `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management`. Set the configuration ID as the Worker secret `FACEBOOK_CONFIG_ID`. The Worker then sends `config_id` in the login URL instead of `scope`.

## 3. Test with your own Page (Development mode)

1. In **App roles > Roles**, make sure your Facebook account has the **Administrator** role.
2. Open `https://app.apexdaily.work/tools/facebook-auto-post.html`, create an account, press **Connect Facebook**.
3. The Facebook login window asks for `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management`. Approve them only for the Pages you pick.
4. Press **Choose a Page**, then **Connect this Page**.
5. Run all four post types: text now, photo now, video now, link scheduled 2 minutes ahead. Confirm the posts show on your Page and the scheduled one is sent by the cron.
6. Open the AI writer, set a topic, press **Write a draft now**, approve it, then test auto-publish for one post.
7. Record a screen video of this whole flow (you will need it for App Review). Show the login window with the permissions list, the Page picker, a successful post on the Page, scheduling, and the AI draft.

## 4. Prepare the permission descriptions

In **App Review > Permissions and Features**, request these four permissions:

| Permission | Why the app needs it (paste and adjust) |
| --- | --- |
| `pages_show_list` | Shows the list of Facebook Pages the user manages so the user can choose which Page to connect to ApexDaily Page Auto Post. |
| `pages_read_engagement` | Reads basic information about the connected Page (Page name, category and ID) so the dashboard shows the right Page. |
| `pages_manage_posts` | Publishes the text, photo, video and link posts that the user writes, schedules or approves for their own connected Page. |
| `business_management` | Reads the business portfolios the user manages so the Pages in them also appear in the Page picker. It does not change business settings. |

Do not request extra permissions. Ask only for these four. In the "Data use" question, say the data is used only to publish user-approved posts and is not sold or used for advertising.

## 5. Submit for App Review

1. Go to **App Review > Requests** and choose **Get advanced access** for each of the four permissions above.
2. For each permission, complete the form:
   - A short description of the use case (use the table above).
   - A screencast link (YouTube unlisted or Google Drive with link sharing). The screencast must show:
     1. How a user opens the tool and signs in with Facebook.
     2. The Facebook login window and the permission request.
     3. The Page picker and connecting a Page.
     4. Publishing a post and showing it live on the Page.
     5. Scheduling a post.
     6. The AI writer draft and approval step.
     7. Data deletion: the **Delete account and data** button and the `data-deletion.html` page.
   - The test steps for the reviewer, including a test user or clear steps to create an account.
3. Press **Submit for review**. Replies usually take 1–7 days.

## 6. Common reasons for rejection and how to avoid them

- **Screencast does not show the permission being used.** Show each permission doing its job: the Page list, the Page info, and publishing a post.
- **Privacy Policy or Data Deletion URL missing or unreachable.** Check both URLs open in a private browser window without login.
- **App Secret in the frontend.** Not the case here: the App Secret is only in Worker secrets.
- **Asking for more permissions than needed.** We ask only for four, and each one has a clear use in the table above.
- **Login flow must be official.** The connect button redirects to `facebook.com/vN/dialog/oauth`; there is no password field anywhere.
- **No clear use of the data.** Explain that posts are published only after the user creates, schedules or approves them.
- **Business verification.** Some permissions need Business verification in **Business settings > Security center**. Start it early; it can take several days.

## 7. After approval

1. Switch the app to **Live** in the app dashboard (top toggle).
2. Publish the App Review screencast link only if it does not expose personal data.
3. Keep the Privacy Policy, Terms and Data Deletion pages online at the same URLs.
4. Monitor failures in the tool's history list. A Facebook token error (code 190) shows the Reconnect notice in the dashboard. If you change the Facebook redirect URI, update both the Meta app and `wrangler.toml` together.

## 8. Token expiry

Long-lived Facebook user tokens last about 60 days, and Page tokens share that lifetime. The Worker stores an estimated expiry date (50 days) and the dashboard shows a reconnect warning 7 days before. Pressing **Refresh token** or **Connect Facebook** again renews the tokens without touching existing posts.
