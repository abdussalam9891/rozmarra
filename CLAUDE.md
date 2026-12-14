# CLAUDE.md — Rozmarra

Rozmarra ("roz ka hisaab") is a mobile-first PWA for a family to log household spending and see where money goes. First users: my own family (3–5 people on cheap Android phones and iPhones, comfortable with WhatsApp, not with complex apps). The full v1 spec is in `prompt.md` — read it before starting any new phase.

## Stack
- Next.js (App Router) + TypeScript (strict)
- Tailwind CSS + shadcn/ui
- Supabase (Postgres, Auth, RLS)
- PWA (manifest + service worker), deployed on Vercel
- Vitest for unit tests, Zod for validation

## Commands
- `npm run dev` — local dev server
- `npm run build` — production build (must pass before finishing any phase)
- `npm run lint` — ESLint
- `npm run test` — Vitest
- `npm run test:e2e` — Playwright layout checks on `/demo` at 360px (uses installed Chrome; reuses a running dev server)
- `npx supabase db push` / `npx supabase migration new <name>` — migrations
- `npx supabase start -x studio,storage-api,imgproxy,realtime,edge-runtime,logflare,vector,mailpit,supavisor,postgres-meta,postgrest` then `npx supabase test db` — pgTAP on the local Docker stack (never production); `npx supabase stop` after
- `npx supabase db query --remote --yes -f supabase/demo/seed-demo.sql` — ~6 months of demo bills for the "abdus family" home; `supabase/demo/clear-demo.sql` removes them (hard delete)
- `npm run demo:fixture` — re-record what the real SQL returns for the `/demo` data (throwaway Docker Postgres, never Supabase); run after changing a read SQL function, then update `lib/demo/queries.ts`
- `npm run eval:parse -- --provider gemini|anthropic` — accuracy of "Likh ke daalo"; calls the real AI, so only run it when I ask
(Update this list if the scripts change.)

## Non-negotiable rules
1. **Money = integer paise (`bigint`).** ₹70 → `7000`. Never floats. All formatting goes through `lib/money.ts`.
2. **Dates = IST (`Asia/Kolkata`).** `spent_on` is a `date` computed in IST. Use the helpers in `lib/dates.ts`; never call `new Date().toISOString().slice(0,10)` for a day.
3. **Every data table has `space_id` and RLS.** No table without RLS policies. Never trust a `space_id` sent from the client — membership is enforced in the database.
4. **The bill total is the truth.** Items and item prices are optional. `total_paise` may be null only for "price missing" entries.
5. **Soft delete** bills (`deleted_at`); all queries exclude deleted rows.
6. **Aggregates in SQL** (functions/RPC), not by fetching all rows to the client.
7. **Schema changes only through new migration files** in `supabase/migrations/`. Never edit an applied migration.
8. Never commit secrets. Every env var is listed in `.env.example`.

## UX rules
- Speed first: logging an expense must take under 5 seconds on the fast path. Don't add taps to it.
- Design at 360px width first. Tap targets ≥ 48px. Numeric inputs use `inputmode="numeric"`.
- 3 bottom tabs only: Add · History · Insights. Settings is its own page (`/settings`, opened from the header gear, ← top bar, no bottom tabs), not a tab.
- Three languages, chosen per phone: plain English (default), Hinglish ("Kitna kharcha hua?", "Aaj", "Kal") and Hindi. Never hardcode user-facing text: add it to every dictionary in `lib/i18n/` (`hinglish.ts` defines the keys; long privacy text is in `lib/i18n/privacy/`) (`useT()` in client components, `await getT()` on the server). Validation/action errors are `t.err` codes. Every icon has a text label.
- One palette, bahi-khata, as tokens in `app/globals.css` (repeated for the manifest in `lib/brand.ts`), each with a light and a dark value (`:root[data-theme="dark"]`; warm, never pure black). Light / Dark / System is chosen per phone in Settings (`lib/theme.ts`), so check every screen in both. Bahi red (`primary`/`brand`) = main action, active tab, selected tile/chip; as text, icon or bar use `brand-ink`. Haldi (`gold`) = underline or outline, only dark text on it. Errors are burnt orange (`danger`) with an icon (`FieldError`), never red. Never hardcode a colour.
- Fonts: Instrument Serif (`font-display`) only for the family name, totals and the big amount in the manual form — never buttons, labels or body text, never below 20px. Screen/dialog titles use `rz-title` (sans 600). Card amounts: sans 600, `tabular-nums`. Weights 400/500/600 only (700+ only in the logo); no italics. Uppercase section labels: `eyebrow` (12px, 600, 0.06em). Text: 16px primary, 14px secondary, 12px nav/section labels. `e2e/sizes.spec.ts` checks these at 360px.
- Chips, not dropdowns. Every delete asks first with `ConfirmDialog` (a stray tap must not delete), and then still shows a toast with Undo where it can be undone. No "Are you sure?" for anything else.
- Empty states and loading skeletons on every list.

## Code conventions
- Server Components by default; `"use client"` only where needed.
- Folders: `app/(auth)`, `app/(app)/{add,history,insights}`, `components/`, `lib/`, `supabase/migrations/`, `supabase/seed.sql`.
- Zod-validate every write (server actions or route handlers).
- Supabase types generated into `lib/database.types.ts`; don't hand-write DB types.
- Small, focused components. No new dependency without asking me first.

## Workflow
- Work phase by phase as listed in `prompt.md`. After each phase: run build, lint and tests; summarise what changed; list any manual steps for me (Supabase dashboard, env vars); then **stop and wait for "go"**.
- If something in the spec is unclear or seems wrong, ask instead of guessing.
- When fixing a bug, explain the cause in one or two lines before changing code.

## Out of scope for now (do not build or scaffold)
Payments/subscriptions, landing page, WhatsApp/Telegram bot, LLM use beyond "Likh ke daalo" on Add, receipt scanning, SMS reading, per-category budgets (the monthly home budget exists; `space_budgets.category_id` is kept for them), student-mode UI, push notifications, native app. Keep `spaces.type` in the schema so student mode can come later.
