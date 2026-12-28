# Costs — Facebook Page Auto Post

The costs below were checked against the public Cloudflare, Google and Meta pricing pages in December 2026. Prices change; check the live pricing pages before you scale.

## Summary

| Service | Free tier | Typical cost for this tool |
| --- | --- | --- |
| GitHub Pages (site) | Free for public repos | **$0** |
| Cloudflare Workers | 100,000 requests/day, Cron Triggers included | **$0** small, **$5/month** paid plan for production headroom |
| Cloudflare D1 (database) | 5 GB storage, 5 million rows read/day, 100,000 rows written/day | **$0** on free tier; included in $5 Workers plan |
| Cloudflare R2 (photos and videos) | 10 GB storage, 1 million writes/month, 10 million reads/month, no egress fee | **$0** for a small site; $0.015/GB-month above 10 GB |
| Google Gemini API (AI writer) | Free tier on Gemini Flash models with rate limits | About **$0.0003–0.001 per post** on paid tier |
| Meta Facebook Graph API + App Review | Free | **$0** |
| Domain | You already own apexdaily.work | **$0 extra** |

**Realistic total for the first users: $0/month on free tiers.**
If you want no daily request limits and better support, add the Cloudflare Workers Paid plan: **$5/month**. That plan also includes the paid D1 limits (25 billion row reads/month, 50 million row writes/month, 5 GB storage, then $0.75/GB-month).

## Worked example

Assume 50 users, 3 connected Pages each, 2 post types mostly text, 2 media uploads per user per month (2 MB photo, 15 MB video), 3 AI drafts per user per day:

- **Workers requests:** cron runs every minute = 43,200 runs/month, each a few requests; users add a few thousand. Far below 100,000/day.
- **D1:** tens of thousands of row reads and writes per month. Far below the free limits.
- **R2:** ~50 users × 2 files × ~8 MB average ≈ 0.8 GB. Below 10 GB free. No egress charge when Facebook fetches the file.
- **Gemini:** 50 users × 3 drafts/day × 30 days = 4,500 drafts/month. Each draft is about 80 input tokens + 120 output tokens. On paid Gemini Flash pricing (about $0.30 per 1M input tokens and $2.50 per 1M output tokens) that is under **$2/month**. On the free tier it is $0 within rate limits.

## Cost controls already built in

- 3 Pages per account
- 10 posts per day and 150 posts per month per account
- 5 AI drafts per day per account
- Photo uploads ≤ 10 MB, video uploads ≤ 50 MB
- Media deleted when a post is deleted, when a Page is disconnected and when the account is deleted
- The cron trigger does one lightweight query per minute and only calls Gemini once per Page per day

## What can raise the bill

- Many users uploading large videos (R2 storage above 10 GB, or video size limits raised)
- Running the Worker on the paid plan (fixed $5/month) plus D1/R2 overage
- Raising AI limits

## What is not needed

- No paid API for Facebook posting
- No payment card for users
- No separate server or database host
