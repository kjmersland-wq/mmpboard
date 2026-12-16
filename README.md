# MMP Board

A private analytics dashboard for tracking traffic, clicks, sources and revenue across several web apps. Built for a single user at **mmpboard.com**.

- **Overview**: pageviews, unique visitors, clicks, revenue and MRR across all apps, with change vs the previous period, traffic and revenue trends, and a card per app.
- **Per-app pages**: traffic (pageviews + unique visitors), top pages, sources, clicks and custom events, revenue mix, revenue by plan. Period filters for 7, 30 and 90 days or a custom range.
- **Tracking**: a 1 KB script (`/t.js`) and a `POST /api/track` endpoint. Each app has its own `site_key`.
- **Revenue**: a form to add subscription and one-time entries by hand.
- **PDF reports**: Traffic, Revenue and Combined monthly, for one app or all of them.
- Dark mode by default, with a light mode toggle.

Stack: Next.js 16 (App Router, Cache Components), Tailwind CSS 4, shadcn/ui, Recharts, Supabase, `@react-pdf/renderer`.

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

Open http://localhost:3000 and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

**Without Supabase keys the app runs on generated demo data**, so you can click around before connecting a database. A banner says so at the top of every page.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The one account that can sign in. |
| `AUTH_SECRET` | Signs the session cookie. At least 32 characters: `openssl rand -base64 48`. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Database. The key is used only on the server. The names set by the Vercel Supabase integration (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PROJECT_REF`, also with a custom prefix) work too. |
| `POSTGRES_URL_NON_POOLING` | Optional. When present (the Vercel integration sets it), `npm run build` applies `supabase/schema.sql` automatically. |
| `APP_TIMEZONE` | IANA time zone used to group events into days, e.g. `Europe/Oslo`. |
| `BASE_CURRENCY` | Currency everything is converted to and shown in. Default `EUR`. |
| `SECONDARY_CURRENCY` | Shown in parentheses next to totals. Default `NOK`, `none` to hide. |
| `FX_RATES` | Optional fixed rates per 1 base unit, e.g. `NOK=11.6,USD=1.05`. Otherwise daily ECB rates are used. |
| `POLAR_ACCESS_TOKEN` | Polar organization access token (`products:read`, `subscriptions:read`, `orders:read`). `POLAR_ACCESS_TOKENS` takes several, comma separated. `POLAR_SERVER=sandbox` for the test environment. |
| `CRON_SECRET` | Optional. Protects the daily Polar sync cron. |
| `PY_API_URL` | Local development only: where `scripts/dev-python.py` serves the Python functions. |

### Python analytics layer

Subscription metrics (MRR, churn, ARPU, LTV, trials, failed payments), the MRR forecast, traffic anomalies and the insights list are computed in Python:

- `mmp_analytics/` is the package (stdlib only, no dependencies): Polar client, Supabase REST client, sync, metrics.
- `api/mmp/analytics.py` and `api/mmp/polar_sync.py` are Vercel Python functions (`BaseHTTPRequestHandler`). The Next.js app calls them server-side with a token derived from `AUTH_SECRET`; Vercel Cron calls the sync with `CRON_SECRET`.
- `api/mmp/prune_events.py` runs daily from Vercel Cron and deletes tracked events (visits, clicks, custom events) older than 25 months (`mmp_analytics/retention.py`). Sites promise this retention in their privacy policies, so change both together.
- Locally, run `python3 scripts/dev-python.py` next to `npm run dev` and set `PY_API_URL=http://127.0.0.1:5328`.

Polar data is synced into `polar_products`, `polar_subscriptions` and `polar_orders`. Map each product to an app under *Nettsteder og sporing*; paid Polar orders of mapped products then appear as revenue (view `revenue_all`). The sync runs in the background when the dashboard is opened and the last sync is over an hour old, and daily via cron.

## Supabase setup

**On Vercel with the Supabase integration** nothing else is needed: the variables are picked up automatically and the schema is applied on every build (it's idempotent). Check the build log for `[setup-db] Database schema is up to date`.

**Otherwise:**

1. Create a Supabase project.
2. Open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql) and run it (or run `npm run db:setup` with `POSTGRES_URL_NON_POOLING` set). It creates the `sites`, `events` and `revenue` tables plus the aggregation functions the dashboard calls.
3. Copy the project URL and the **service_role** (or secret) key into `.env.local` (or your host's environment settings).

Row Level Security is enabled with no policies, so the public anon key can't read or write anything. All access goes through the server.

## Tracking your apps

Create a site under **Sites & tracking** to get its `site_key`, then add the snippet to every page of that app:

```html
<script defer src="https://mmpboard.com/t.js" data-site="YOUR_SITE_KEY"></script>
```

That records a pageview on every page load and on client-side navigation (SPA friendly). By default it stores a random visitor id (`mmp_vid`) in localStorage. Add `data-storage="none"` to store nothing on the device; the server then counts visitors with a daily rotating hash of IP and browser (the IP itself is never stored), so a returning visitor counts again on a new day:

```html
<script defer src="https://mmpboard.com/t.js" data-site="YOUR_SITE_KEY" data-storage="none"></script>
```

It also gives you:

```js
// Custom events
window.mmp("signup_completed", { plan: "pro" })
```

```html
<!-- Click tracking: any element with data-mmp-click. Links to other sites are tracked automatically. -->
<button data-mmp-click="Start free trial">Start free trial</button>
```

### `POST /api/track`

You can also send events directly, for example from a server:

```bash
curl -X POST https://mmpboard.com/api/track \
  -H "Content-Type: application/json" \
  -d '{"site_key":"mmp_...","type":"custom","name":"invoice_paid","path":"/billing","metadata":{"amount":49}}'
```

| Field | Required | Notes |
| --- | --- | --- |
| `site_key` | yes | The app's key. |
| `type` | yes | `pageview`, `click` or `custom`. |
| `path` | no | Defaults to `/`. Query strings are stripped; `utm_source` or `ref` becomes the source. |
| `referrer` | no | Full URL. Stored as-is plus a normalized host for the sources breakdown. |
| `name` | no | Custom event name or click label. |
| `metadata` | no | Any JSON object, up to 4 KB. |
| `visitor_id` | no | Anonymous id. The script sends a random id kept in `localStorage`. Without one, the server uses a daily rotating hash of IP and user agent (raw IPs are never stored). |

Every event is stored with `site_key`, type, path, referrer, timestamp and metadata. When a site has a domain set, browser requests from other origins are rejected. Common bots are ignored.

## How numbers are calculated

- **Unique visitors** are distinct visitor ids over the selected period.
- **Revenue** is the sum of entries dated in the period. Every entry is converted to `BASE_CURRENCY` using the latest ECB reference rates (via the free [Frankfurter API](https://frankfurter.dev), refreshed hourly), and totals also show `SECONDARY_CURRENCY` in parentheses. The rate in use is shown under the revenue charts. Set `FX_RATES` to use fixed rates instead.
- **MRR** with Polar connected is the normalised monthly amount of subscriptions paying at the end of the period (yearly plans / 12), computed in Python, plus manual subscription entries. Without Polar it is subscription revenue dated within one billing month up to the end of the period. Log monthly subscription payments (per plan or per customer) and MRR follows. For yearly plans, enter the monthly equivalent.
- **Change** compares with the period of the same length right before. Full calendar months compare with the previous calendar month.

## Project structure

```
src/
  app/
    (dashboard)/          Signed-in pages: overview, apps/[siteId], revenue, reports, sites
    api/track/            Public event endpoint (CORS enabled)
    api/reports/[type]/   PDF generation (traffic | revenue | monthly)
    login/                Sign-in page and server actions
  components/
    charts/               Recharts wrappers (trend, bars, sparkline, bar list, tooltip)
    dashboard/            KPI cards, panels, app cards, skeletons
    layout/               Sidebar, page header, demo banner
    ui/                   shadcn/ui components
  lib/
    data/                 Data layer: Supabase source, demo source, aggregations
    reports/              Report data builder and PDF document
    auth.ts, session.ts   Single-user auth (signed JWT cookie)
    period.ts, format.ts  Period parsing and number formatting
  proxy.ts                Redirects signed-out visitors to /login
public/t.js               Tracking script
supabase/schema.sql       Database schema and functions
```

## Deploying

Deploys as a standard Next.js app (Vercel works out of the box). Set the environment variables above, point `mmpboard.com` at it, and use `https://mmpboard.com/t.js` in your snippets.
