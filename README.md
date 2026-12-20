# Glifz Analytics

Private, cookieless web analytics for Glifz sites. Separate Next.js app, deployed on its own domain (`analytics.glifz.com`).

## How it works

- Sites send events to `POST /api/collect` (pageviews, engaged time, Core Web Vitals). Only origins listed in `SITES` are accepted.
- Visitors are counted with a daily-rotating salted hash of IP + user agent. No cookies, nothing personal stored.
- Country, region and city come from Vercel's geo headers.
- The dashboard is locked behind passwordless email sign-in: a 6-digit code is emailed (Resend) to one of `ADMIN_EMAILS`.
  - Codes are HMAC-hashed, expire in 10 minutes, are single-use, and lock after 5 wrong tries.
  - Rate limits apply per email and per IP.
  - Sessions are a signed httpOnly cookie, backed by a revocable database row tied to the browser.
  - Every sign-in attempt is logged.

## Environment

See `.env.example`.

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres. Tables are created automatically on first request. |
| `ADMIN_SESSION_SECRET` | yes | 32+ random chars: `openssl rand -base64 48` |
| `RESEND_API_KEY` | prod | Without it in dev, the code is printed to the server console. |
| `ADMIN_MAIL_FROM` | no | Must be on a domain verified in Resend. Default `Glifz Analytics <admin@glifz.com>` |
| `ADMIN_EMAILS` | no | Comma separated. Defaults to akash@, jinan@, hello@glifz.com |
| `SITES` | no | `id|Name|origin1,origin2;id2|...` Default `glifz.com|Glifz|https://glifz.com,https://www.glifz.com` |
| `ANALYTICS_TZ` | no | Default `Asia/Kolkata` |

## Tracking a site

The Glifz landing has `components/Analytics.tsx`, which posts to `NEXT_PUBLIC_ANALYTICS_URL` (default `https://analytics.glifz.com`).

## Develop

```bash
createdb glifz_analytics_dev
npm install
npm run dev   # http://localhost:3002
```
