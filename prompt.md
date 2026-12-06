# Build Rozmarra v1 — family household expense tracker (mobile-first PWA)

You are building v1 of **Rozmarra** ("roz ka hisaab"), a mobile-first web app my family will use on their phones to log where household money goes and see where we can cut back. My family is the first and only user for now. Build it so more families can be added later without a rewrite, but do NOT build anything for public launch yet.

Work in phases (listed at the bottom). **After each phase, stop, summarise what you built, list anything I must do manually (env vars, Supabase dashboard steps), and wait for my "go" before the next phase.** Ask me before adding any dependency not listed here.

---

## 1. Users and design principles

- Users: 3–5 family members, all on Android/iPhone, comfortable with WhatsApp and Instagram but not with "apps with forms".
- **Speed is the #1 requirement.** Logging an expense must take under 5 seconds on the fast path. If a design choice adds a tap to the fast path, don't make it.
- Copy familiar patterns: big green floating ➕ button (like WhatsApp), bottom tab bar with exactly 3 tabs: **Add · History · Insights**. History looks like a chat feed grouped by day.
- Plain Hinglish labels, no jargon: "Kitna kharcha hua?", "Kis cheez pe?", "Save", "Undo". Every icon has a text label under it.
- Tap targets ≥ 48px. Numeric fields use `inputmode="numeric"` so the number keypad opens automatically.
- Chips instead of dropdowns. No confirmation pop-ups — after save show a toast "✓ Added · Undo" (5 s).
- Log in once, stay logged in.
- Design for 360px width first. Must look good on a cheap Android phone. Light theme only for v1.

## 2. Stack

- Next.js (latest stable, App Router) + TypeScript (strict)
- Tailwind CSS + shadcn/ui
- Supabase: Postgres, Auth, Row Level Security, Storage (not needed in v1)
- PWA: web app manifest + service worker (use `@serwist/next` or the current recommended Next.js PWA approach — check and tell me which you chose)
- Deploy target: Vercel
- Charts: a lightweight option (e.g. Recharts) — only if a simple CSS bar isn't enough

## 3. Hard rules (do not break these)

1. **Money is stored as integer paise** (`bigint`). ₹70 → `7000`. Never floats. Format with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.
2. **Dates are IST.** Store `spent_on` as a `date` computed in `Asia/Kolkata`, plus `created_at timestamptz`. An entry at 00:30 IST belongs to that IST day. Write a single helper for "today in IST" and use it everywhere.
3. **Multi-tenant from day one.** Every data row has `space_id`. RLS on every table: a user can only read/write rows of spaces they are a member of. No table without RLS.
4. **The bill total is the truth.** Items inside a bill are optional; item prices are optional.
5. Never trust the client for `space_id` membership — enforce in RLS.

## 4. Auth

- Supabase Auth with **Google sign-in** and **email magic link**. (No phone OTP in v1 — it needs a paid SMS provider. Leave a TODO.)
- After first login: if the user has no space, show "Naya ghar banao" (create space, enter a name like "Salam Family") or "Invite code daalo" (join with a 6-character code).
- Each space has an invite code; the Settings sheet shows it with a "Share on WhatsApp" button (`https://wa.me/?text=...`).

## 5. Data model (write as Supabase SQL migrations)

```
spaces(id uuid pk, name text, type text check in ('family','student') default 'family',
       invite_code text unique, created_by uuid, created_at timestamptz)

space_members(space_id uuid fk, user_id uuid fk auth.users, display_name text,
              role text check in ('owner','member') default 'member', joined_at timestamptz,
              primary key (space_id, user_id))

categories(id uuid pk, space_id uuid null fk,   -- null = global default
           name text, emoji text, is_fixed boolean default false, sort_order int)

items(id uuid pk, space_id uuid null fk,        -- null = global starter item
      name text, emoji text, default_unit text check in ('pcs','packet','kg','g','l','ml','dozen'),
      category_id uuid fk, created_at timestamptz)

bills(id uuid pk, space_id uuid fk, added_by uuid fk,
      spent_on date not null, total_paise bigint null,     -- null only for "price forgotten" entries
      category_id uuid fk, payment_mode text check in ('cash','upi','card','other') default 'upi',
      note text null, price_missing boolean generated (total_paise is null),
      created_at timestamptz, updated_at timestamptz, deleted_at timestamptz null)

bill_items(id uuid pk, bill_id uuid fk on delete cascade, item_id uuid fk,
           qty numeric(10,2) not null default 1, unit text, price_paise bigint null)

item_last_price(view or table): latest known price_paise per (space_id, item_id, unit)
```

- Soft delete bills (`deleted_at`) so Undo is trivial.
- Edit/delete permission: the person who added the bill OR the space owner.
- Add indexes on `bills(space_id, spent_on desc)` and `bill_items(bill_id)`.

### Default categories (global, seed them)

| Category | Emoji | Fixed? |
|---|---|---|
| Ration / Groceries | 🛒 | no |
| Doodh & Dairy | 🥛 | no |
| Sabzi & Fruits | 🥬 | no |
| Bahar Khana / Delivery | 🍔 | no |
| Bills (Bijli, Phone, Net) | 💡 | yes |
| Travel / Petrol | ⛽ | no |
| Shopping | 🛍️ | no |
| Health | 💊 | no |
| Education | 📚 | yes |
| Rent / EMI | 🏠 | yes |
| Other | ➕ | no |

### Starter items (global, seed ~40 with emoji, default unit, category)

Milk packet 🥛, Curd 🥣, Paneer 🧀, Butter 🧈, Eggs 🥚, Bread 🍞, Biscuits 🍪, Atta 🌾, Rice 🍚, Dal 🫘, Sugar/Chini 🧂, Salt, Cooking oil 🫒, Tea patti ☕, Coffee, Masala, Besan, Poha, Maggi 🍜, Namkeen, Banana 🍌, Apple 🍎, Onion 🧅, Potato 🥔, Tomato 🍅, Green chilli 🌶️, Ginger, Garlic 🧄, Lemon 🍋, Coriander 🌿, Chicken 🍗, Soap 🧼, Detergent, Shampoo, Toothpaste 🪥, Dishwash, Gas cylinder 🔥, Water can 💧, Newspaper 📰, Other item ➕.
Use emoji for now; design the item tile so an image URL can replace the emoji later (fallback to emoji if image missing).

## 6. Screens (v1 scope)

### A. Add (home screen — the app opens here)
Fast path, top to bottom on one screen:
1. Big amount field, autofocused, numeric keypad: "Kitna kharcha hua?"
2. Category chips (2 rows, horizontally scrollable if needed), most-used first for this space.
3. Optional small row: date (default "Aaj", tap for yesterday/date picker), payment mode chips (UPI default), note.
4. Big **Save** button. Saves, shows "✓ Added · Undo" toast, resets the form.

Optional detail: a collapsible **"Items add karo ▾"** section:
- Grid of item tiles (emoji + name), ordered by how often this space bought each item (fallback: starter order). Search box on top; if no match, "＋ Add '<text>'" creates a space-specific item.
- Tapping a tile adds it with qty 1 and shows a − / + stepper (step 1 for pcs/packet/dozen, 0.5 for kg/l). Price field **pre-filled with the last price for that item/unit** in this space; editable; can be left blank.
- Below the items: "Items ka total ₹X · Bill total ₹Y". If items < bill → show "₹Z unaccounted" (allowed). If items > bill → warn "Items ka total bill se zyada hai" (allowed, but warn). If bill total is empty and items have prices → offer "Use items total as bill total".
- Allowed edge case: items with no prices and no bill total → save as `price_missing` with a visible orange tag; keep these rare.

### B. History
- Feed grouped by IST day, newest first. Day header: "Aaj · ₹340", "Kal · ₹1,120", "Sat, 5 Dec · ₹780".
- Each bill row: category emoji, category name or first items ("Milk, Bread +2"), who added it (first name), amount (or orange "Price missing").
- Tap → bottom sheet with full detail, Edit, Delete (soft delete with Undo).
- Filter chips at top: All / by member / by category. Month switcher.

### C. Insights (current month, with month switcher)
Order matters — sentence first, charts after:
1. One-line summary: "Is mahine sabse zyada: Ration ₹6,200 (pichle mahine se ↑18%)".
2. Totals: this month total, split into **Fixed** and **Variable**.
3. **Variable spending by category**, ranked, as horizontal bars, each with ↑/↓ % vs last month.
4. **Top repeated items** (from itemised bills): "Milk packet — 34 times · ₹2,100".
5. **Per member** totals.
6. Data honesty line: "Ration ka 68% itemised hai" and "Other: X% of spend" (show a hint if Other > 10%).
- Compute aggregates in Postgres (SQL functions / RPC), not by pulling all rows to the client.

### D. Settings (sheet from a header icon, not a tab)
Space name, members list, invite code + Share on WhatsApp, my display name, logout. Also an **"Export CSV"** button for the selected month.

## 7. PWA and offline

- Manifest: name "Rozmarra", short_name "Rozmarra", theme colour green, standalone display, proper icons (generate simple placeholder icons; I'll replace them).
- **Install guide**: on first visit, if not installed — Android: use `beforeinstallprompt` to show an "App install karo" button; iPhone Safari: show a 3-step visual guide (Share → Add to Home Screen → Add).
- **Offline queue**: if saving fails due to no network, store the bill in IndexedDB, show "Saved offline — will sync", and sync automatically when back online. Use a client-generated UUID so retries can't create duplicates.
- Cache the app shell and static assets so the Add screen opens offline.

## 8. Explicitly OUT of scope for v1 (do not build, do not scaffold)

Subscriptions/payments, landing page, WhatsApp/Telegram bot, LLM parsing, receipt scanning, SMS reading, budgets/limits, student-mode UI, dark mode, push notifications, Hindi-script UI, native app.
(Do keep `spaces.type` in the schema so student mode can come later.)

## 9. Code quality

- Folder structure: `app/(auth)`, `app/(app)/add`, `app/(app)/history`, `app/(app)/insights`, `components/`, `lib/` (supabase clients, money, dates, offline queue), `supabase/migrations/`, `supabase/seed.sql`.
- Server Components by default; Client Components only where interaction needs it.
- Money and date helpers in `lib/money.ts` and `lib/dates.ts` with unit tests (Vitest) — especially IST day boundaries and paise conversion.
- Zod validation on every write.
- Accessible: labels on inputs, focus states, sufficient contrast.
- `.env.example` with every variable needed. Never commit secrets.
- README: local setup, Supabase setup steps, deploy to Vercel.

## 10. Phases (stop after each)

1. **Setup** — Next.js + Tailwind + shadcn, Supabase client/server helpers, env example, folder structure, money/date helpers + tests.
2. **Database** — migrations for all tables, RLS policies, seed categories + starter items, aggregate SQL functions. Include a short RLS test plan (two users in two spaces must never see each other's data).
3. **Auth + spaces** — Google + magic link login, create/join space, invite code, settings sheet.
4. **Add screen** — fast path first, then the items grid with steppers, last-price prefill, and totals reconciliation.
5. **History** — day-grouped feed, detail sheet, edit, soft delete + undo, filters.
6. **Insights** — all six blocks above, from SQL functions.
7. **PWA + offline** — manifest, icons, install guide, service worker, offline queue with dedupe.
8. **Polish + deploy checklist** — test on a 360px viewport, fix tap targets, empty states ("Abhi tak kuch nahi — ➕ dabao"), loading skeletons, CSV export, README, Vercel deploy steps.

Acceptance test for the whole v1: a family member who has never seen the app can log "Milk ₹70" in under 10 seconds with no help, and the expense appears on every other member's History within a few seconds of refresh.
