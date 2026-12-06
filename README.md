# Rozmarra — roz ka hisaab

A mobile-first PWA for a family to log household expenses and see where money goes.

> Status: Phase 1 (setup). Full Supabase and Vercel instructions come in Phase 8.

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
| `npm test` | Vitest unit tests (money + IST dates) |
| `npm run typecheck` | Generate Next route types, then run `tsc` |
| `npm run lint` | ESLint |

## Layout

```
app/(auth)/login        login (Phase 3)
app/(app)/add           Add screen — the app opens here
app/(app)/history       History feed
app/(app)/insights      Insights
components/             UI (shadcn components in components/ui)
lib/money.ts            paise helpers — money is ALWAYS integer paise
lib/dates.ts            IST helpers — use todayIST(), never toISOString()
lib/env.ts              Zod-validated public env
lib/supabase/           browser, server and proxy (session refresh) clients
proxy.ts                Next 16 proxy (formerly middleware) — refreshes the auth session
supabase/migrations/    SQL migrations (Phase 2)
```

## Database (Supabase CLI)

The CLI is a dev dependency, so use it through `npx supabase` or the npm scripts.

```bash
npx supabase login                                   # once per machine
npx supabase link --project-ref <your-project-ref>   # once per clone; asks for the DB password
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

Tests: `supabase/tests/database/rls.test.sql` has 73 assertions. Users A and B are in separate spaces, and C joins A's space as a member.

## Rules

1. Money is stored and handled as integer **paise** (`bigint` in Postgres). Use `parseRupeesToPaise` for input and `formatINR` for display.
2. The day an expense belongs to is its **IST** date. Use `todayIST()` and `toISTDate()` from `lib/dates.ts`.
3. Every data row has `space_id`, and every table has RLS.
