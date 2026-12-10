# Rozmarra — roz ka hisaab

A mobile-first PWA for a family to log household expenses and see where money goes.

> Status: v1 feature-complete (Phases 1–8). Add · History · Insights, offline saving, installable PWA, CSV export.

## Stack

Next.js 16 (App Router, TypeScript strict) · Tailwind CSS v4 · shadcn/ui · Supabase (`@supabase/ssr`) · Zod · Vitest

## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in the Supabase values
npm run dev                  # http://localhost:3000
```

The app starts without Supabase env vars set; the session refresh in `proxy.ts` simply does nothing until they're added.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build (use this to test the service worker / offline) |
| `npm test` | Vitest unit tests |
| `npm run typecheck` | Generate Next route types, then run `tsc` |
| `npm run lint` | ESLint |

## Layout

```
app/(auth)/login        login (Google, email link or 6-digit code)
app/(app)/add           Add screen — the app opens here
app/(app)/history       History feed
app/(app)/insights      Insights
app/(app)/export        GET /export?month=YYYY-MM → CSV download
app/manifest.ts         PWA manifest; app/icons/ generates placeholder icons
public/sw.js            service worker (hand-written, no build step)
components/             UI (shadcn components in components/ui)
lib/money.ts            paise helpers — money is ALWAYS integer paise
lib/dates.ts            IST helpers — use todayIST(), never toISOString()
lib/env.ts              Zod-validated public env
lib/supabase/           browser, server and proxy (session refresh) clients
lib/offline/            offline queue (IndexedDB) and sync
lib/csv.ts              month export
proxy.ts                Next 16 proxy (formerly middleware) — refreshes the auth session
supabase/migrations/    SQL migrations
```

## Where it runs

| | |
|---|---|
| Supabase project | `rozmarra_v2`, ref `wdhpbrqggxlgagufjbah`, region `ap-south-1` (Mumbai) |
| Supabase URL | `https://wdhpbrqggxlgagufjbah.supabase.co` |
| Google OAuth callback | `https://wdhpbrqggxlgagufjbah.supabase.co/auth/v1/callback` |
| Vercel | team `abdus-projects-5719d322`, project `rozmarra`, https://rozmarra.vercel.app |
| Vercel functions | `bom1` (Mumbai), set in `vercel.json` |
| Deploys | every push to `main` deploys to production (GitHub repo connected in Vercel) |

Keep the Vercel function region next to the database: every page makes several database calls in a row, so a far-away region adds that distance to each one. The first project was in Seoul (`ap-northeast-2`) and was replaced by this one in December 2026, so it held only test data. If the database ever moves again, change `regions` in `vercel.json` to match.

Demo data: `supabase/demo/seed-demo.sql` fills one home (named in `v_home_name`) with about 6 months of bills. `supabase/demo/clear-demo.sql` removes demo bills from every home and keeps bills typed in the app.

Public demo: `/demo` runs the real Add, History and Insights screens on a generated sample family (`lib/demo/`), held in memory in the visitor's tab. It never calls Supabase. Components reach data through `useBackend()` (`components/backend/`), so they must not import server actions directly. `lib/demo/queries.ts` repeats the read SQL in TypeScript: after changing one of those SQL functions, update it and run `npm run demo:fixture`.

## Database (Supabase CLI)

The CLI is a dev dependency, so use it through `npx supabase` or the npm scripts.

```bash
npx supabase login                                   # once per machine
npx supabase link --project-ref wdhpbrqggxlgagufjbah  # once per clone
npm run db:push    # apply supabase/migrations to the linked project
npm run db:test    # pgTAP RLS tests via `supabase test db` (needs Docker)
npm run db:test:remote   # same tests, no Docker: one aborted transaction, leaves no data
npm run db:types   # regenerate lib/database.types.ts
npm run db:new -- <name>   # new migration; never edit one that's already applied
```

| Migration | What |
|---|---|
| `…_core_schema` | tables, constraints, indexes, integrity triggers |
| `…_rls_and_rpcs` | RLS + column grants, `create_space`, `join_space`, `save_bill` |
| `…_seed_globals` | 11 global categories, 40 starter items (read-only) |
| `…_read_functions` | `item_last_price` view, `space_categories`, `space_items`, `get_month_insights` |
| `…_history_feed` | `space_history` (History feed, also used by the CSV export) |

Tests: `supabase/tests/database/rls.test.sql` (79 assertions; users A and B are in separate spaces, and C joins A's space as a member), `history.test.sql` (16 assertions) and `delete_account.test.sql` (21 assertions).

## Auth setup (dashboards)

Google is the main login. The email link + 6-digit code is the backup. No env vars are involved: the Google client secret lives only in Supabase.

**Google Cloud Console** (project `Rozmarra`)
1. Google Auth Platform → Get started: app name `Rozmarra`, audience **External**. Branding: **no logo** (a logo triggers verification). Authorized domains: `<project-ref>.supabase.co` (plus your Vercel domain later).
2. Data access: only `openid`, `userinfo.email`, `userinfo.profile`.
3. Audience → **Publish app** (otherwise only listed test users can log in).
4. Clients → Create client → Web application. JS origins: `http://localhost:3000` (+ Vercel URL). Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`. Copy the ID and secret (the secret is shown once).

**Supabase dashboard**
1. Authentication → Sign In / Providers → **Google**: enable, paste client ID + secret.
2. Authentication → URL Configuration: Site URL `http://localhost:3000` (production URL at deploy). Redirect URLs: `http://localhost:3000/**`, `https://<your-app>.vercel.app/**`.
3. Authentication → Emails → Templates → **Magic Link** *and* **Confirm signup**: set the body to
   ```html
   <h2>Rozmarra login</h2>
   <p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Login karo</a></p>
   <p>Ya app mein yeh code daalo: <strong>{{ .Token }}</strong></p>
   ```
   The app sends `RedirectTo` as exactly `<origin>/auth/confirm` (no query string). A token-hash link works in any browser (e.g. inside the Gmail app). The code is for iPhone home-screen apps, which don't share login with Safari.
4. Email delivery: Supabase's built-in sender only delivers to your Supabase org's team members, a few emails an hour. Until custom SMTP is set up (Authentication → Emails → SMTP Settings), family members should use Google.

**Flow:** `/login` → Google (`/auth/callback`) or email link (`/auth/confirm`) or code → `/` → no space yet → `/welcome` (create a space or join with a code) → `/add`. Settings is its own page (`/settings`), opened from the header gear.

## PWA and offline

- **Service worker:** `public/sw.js` is hand-written (no `@serwist/next`, so no extra dependency). It registers only in production builds, so test it with `npm run build && npm start`, not `npm run dev`.
  - `/_next/static/*`, icons and the manifest are served cache-first.
  - `/add`, `/history` and `/insights` are network-first. The last good copy is kept, so the app opens without network.
  - Everything else (server actions, auth, Supabase, `/export`) always goes to the network.
  - Logout deletes the saved pages. To drop every old cache after a big change, bump `VERSION` in `sw.js`.
- **Offline saving:** if there's no network, or a save takes over 12 s, the bill goes into IndexedDB ("Offline save ho gaya"). It syncs when the network returns, when the app comes back to the foreground, and every 30 s. Each bill carries a client-generated UUID and `save_bill` is idempotent on it, so retries never create duplicates. Edits need the network.
- **Install:** Android Chrome shows an "Install karo" button (`beforeinstallprompt`). iPhone Safari shows a 3-step guide (Share → Add to Home Screen → Add). Installing needs HTTPS, so try it on a Vercel URL, not localhost over Wi-Fi.
- **Icons:** `public/icons/` (`icon.svg`, `icon-192.png`, `icon-512.png`, `maskable-192.png`, `maskable-512.png`, `apple-touch-icon.png`) and `app/favicon.ico`. Share previews use `app/opengraph-image.jpg` and `app/twitter-image.jpg`.

## CSV export

Settings → **Export CSV** downloads the month that's open on History or Insights (otherwise the current month) as `rozmarra-YYYY-MM.csv`. There is one row per bill, oldest first, with these columns: Date, Category, Amount (INR, plain decimal), Price missing, Payment, Items, Note, Added by. The file is UTF-8 with a BOM, so ₹ and emoji open correctly in Excel. Text people typed that starts with `=`, `+`, `-` or `@` gets a leading `'`, so a spreadsheet can't run it as a formula.

## Deploy to Vercel

1. **Database first.** Run `npm run db:push`, then `npm run db:test:remote`. All pgTAP tests must pass.
2. **Import the repo** in Vercel (Add New → Project → pick the GitHub repo). The framework is detected as Next.js. Leave the build command (`next build`) and output settings as they are.
3. **Environment variables** (Settings → Environment Variables, for Production *and* Preview):
   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the `sb_publishable_…` key |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-app>.vercel.app` (optional) |
   | `CONTACT_EMAIL` | email shown publicly on `/privacy` (set before sharing outside the family) |

   `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.
4. **Deploy**, then note the production URL.
5. **Supabase → Authentication → URL Configuration:** set Site URL to the production URL. Add `https://<your-app>.vercel.app/**` to Redirect URLs. For preview deployments, also add `https://*-<your-vercel-team>.vercel.app/**`.
6. **Google Cloud Console → Clients → your web client:** add the production URL to *Authorized JavaScript origins*. Add the Vercel domain to the consent screen's *Authorized domains*. The redirect URI stays the Supabase callback.
7. **Smoke test on a real phone** (see the checklist below).

### Release checklist

- [ ] `npm run lint`, `npm test` and `npm run build` pass, and `npm run db:test:remote` passes.
- [ ] Login works with Google and with the email code on the production URL.
- [ ] Create a space, then join it from a second phone with the invite code (WhatsApp share link).
- [ ] Log "Milk ₹70" in under 10 s with no help. Refresh History on the other phone and it's there.
- [ ] Undo after save, and edit and delete from History, all work.
- [ ] Insights shows this month and last month's comparison.
- [ ] Airplane mode: open the app, add a bill ("Offline save ho gaya"), turn the network back on, and it syncs once (no duplicate).
- [ ] Install works on Android (Install karo) and on iPhone (3-step guide). It opens full-screen on `/add`.
- [ ] Export CSV opens in Google Sheets or Excel with ₹ and names intact.
- [ ] At 360 px width (Chrome DevTools, "Galaxy S8+" / custom 360×740), nothing scrolls sideways and every button is ≥ 48 px.

## Rules

1. Money is stored and handled as integer **paise** (`bigint` in Postgres). Use `parseRupeesToPaise` for input and `formatINR` for display.
2. The day an expense belongs to is its **IST** date. Use `todayIST()` and `toISTDate()` from `lib/dates.ts`.
3. Every data row has `space_id`, and every table has RLS.

## After every migration

1. `npm run db:push` — apply it to the linked Supabase project.
2. `npm run db:test:remote` — every pgTAP file must pass (rls, history, access, features).
3. `npm run db:types` — regenerate `lib/database.types.ts`.

## Weekly checks (Supabase → SQL editor)

Who logged this week:

```sql
select m.display_name, count(distinct b.spent_on) as days_logged, count(*) as bills
from bills b join space_members m on m.user_id = b.added_by and m.space_id = b.space_id
where b.deleted_at is null and b.created_at > now() - interval '7 days'
group by 1 order by 2 desc;
```

Errors the app reported (save failures, crashed screens, rejected offline entries):

```sql
select created_at, where_, message from private.app_errors order by created_at desc limit 50;
```

Backup: Settings → "Full backup (all months, CSV)" once a month. The free Supabase plan has no point-in-time recovery.
