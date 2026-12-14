#!/usr/bin/env node
/**
 * Rebuilds lib/demo/__fixtures__/sql-results.json: what the real SQL functions
 * return for a demo dataset. lib/demo/queries.test.ts then checks the demo's
 * TypeScript versions against it, with no database needed.
 *
 *   npm run demo:fixture     (needs Docker running)
 *
 * Run it after changing space_history, space_search, space_categories,
 * space_items, item_last_price, get_month_insights or get_budget.
 *
 * It never contacts Supabase: it starts a throwaway Postgres container with no
 * open ports, applies supabase/migrations to it, and removes it at the end.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "vite";

const IMAGE = "postgres:17-alpine";
const OUT = path.join("lib", "demo", "__fixtures__", "sql-results.json");
const container = `rozmarra-demo-sql-${process.pid}`;

const docker = (args, input) =>
  execFileSync("docker", args, { input, encoding: "utf8", maxBuffer: 1 << 28 });
const psql = (sql) =>
  docker(
    ["exec", "-i", container, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"],
    `set client_encoding = 'UTF8';\n${sql}`,
  );
/** A SQL literal. */
const lit = (v) => (v === null ? "null" : `'${String(v).replaceAll("'", "''")}'`);

// ---------------------------------------------------------------- dataset ----
const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true },
  resolve: { alias: { "@": process.cwd() } },
});
const { generateDemoDb, DEMO_SPACE_ID, SUNITA, RAJESH, AARAV } = await vite.ssrLoadModule("/lib/demo/generate.ts");
const { categoryId, itemByName } = await vite.ssrLoadModule("/lib/demo/catalog.ts");
const { addDays, currentMonthIST, shiftMonth, todayIST } = await vite.ssrLoadModule("/lib/dates.ts");
const { storedNamesMatching } = await vite.ssrLoadModule("/lib/i18n/index.ts");

const now = new Date(); // space_categories() counts back from the real today
const today = todayIST(now);
const db = generateDemoDb(now);

// Cases the sample data doesn't have.
const custom = {
  id: "17e00000-0000-4000-8000-00000000c001", is_global: false, name: "Maggi masala 50%", emoji: "🏷️",
  image_url: null, default_unit: "pcs", category_id: null, sort_order: 1000,
};
db.items = [...db.items, custom];
let n = 0;
const extra = (spent_on, total_paise, category, more = {}) =>
  db.bills.push({
    id: `eeeeeeee-0000-4000-8000-${String(++n).padStart(12, "0")}`,
    added_by: SUNITA, spent_on, total_paise, category_id: categoryId(category), payment_mode: "cash",
    note: null, created_at: new Date(now.getTime() - n * 1000).toISOString(), deleted: false, items: [], ...more,
  });
const line = (name, qty, unit, price_paise) => ({ item_id: itemByName(name).id, qty, unit, price_paise });
extra(today, 99_999, "Shopping", { deleted: true, note: "Swiggy deleted", items: [line("Salt", 1, "packet", 99_999)] });
extra(today, 10_050, "Other", { note: "50% off_sale", added_by: AARAV, items: [{ item_id: custom.id, qty: 3, unit: "pcs", price_paise: 10_000 }] });
extra(today, 1_005, "Ration / Groceries", { items: [line("Butter", 0.4, "kg", 1_005), line("Coffee", 2, "packet", 1_001)] });
extra(today, 3_333, "Ration / Groceries", { items: [line("Dal", 0.7, "kg", 3_333), line("Dal", 250, "g", 2_999)] });
extra(today, null, "Health", { added_by: RAJESH, items: [line("Shampoo", 1, "pcs", null)] });
extra(`${currentMonthIST(now)}-01`, 120_000, "Education", { added_by: RAJESH, note: "School fee" });
for (let i = 0; i < 40; i++) extra(addDays(today, -91), 100, "Education"); // just outside "last 90 days"
for (let i = 0; i < 3; i++) extra(addDays(today, -90), 100, "Education"); // just inside
// A budget from two months ago (applies to last month) and a new one this month.
db.budgets = [
  { effective_from: shiftMonth(currentMonthIST(now), -2), amount_paise: 900_000, include_fixed: false },
  { effective_from: currentMonthIST(now), amount_paise: 2_000_000, include_fixed: true },
];

// ---------------------------------------------------------------- queries ----
const month = currentMonthIST(now);
const last = shiftMonth(month, -1);
const histories = [
  { month, member: null, category: null },
  { month: last, member: AARAV, category: null },
  { month: last, member: SUNITA, category: categoryId("Sabzi & Fruits") },
  { month: shiftMonth(month, -8), member: null, category: null }, // empty month
];
const searches = ["swiggy", "दूध", "maggi", "50%", "f_s", "price yaad", "zzzz"].map((q) => ({ q, names: storedNamesMatching(q) }));
const space = lit(DEMO_SPACE_ID);
const json = (sql) => {
  const claims = lit(JSON.stringify({ sub: SUNITA, role: "authenticated" }));
  const out = psql(`set role authenticated; set request.jwt.claims = ${claims};\n${sql};`).trim();
  return JSON.parse(out);
};
const rows = (from) => json(`select coalesce(jsonb_agg(to_jsonb(r) order by r.n), '[]') from (select row_number() over () as n, x.* from ${from} x) r`);

try {
  docker(["run", "-d", "--rm", "--name", container, "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", IMAGE]);
  // The image starts Postgres twice; only the final one listens on TCP.
  for (let tries = 0; ; tries++) {
    try {
      docker(["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]);
      break;
    } catch (err) {
      if (tries > 60) throw err;
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  // The parts of Supabase the migrations rely on.
  psql(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  `);
  for (const f of fs.readdirSync("supabase/migrations").sort()) {
    psql(fs.readFileSync(path.join("supabase", "migrations", f), "utf8"));
  }

  // replica: no triggers, so created_at can be set and ids can be the demo's own.
  const values = (list, row) => list.map((x, i) => `(${row(x, i).join(",")})`).join(",\n");
  psql(`
    begin;
    set local session_replication_role = replica;
    delete from public.items; delete from public.categories;
    insert into auth.users (id) values ${values(db.members, (m) => [lit(m.userId)])};
    insert into public.spaces (id, name, invite_code) values (${space}, 'Sharma Family', 'ABCDEF');
    insert into public.space_members (space_id, user_id, display_name, role) values
      ${values(db.members, (m) => [space, lit(m.userId), lit(m.displayName), lit(m.role)])};
    insert into public.categories (id, name, emoji, is_fixed, sort_order) values
      ${values(db.categories, (c) => [lit(c.id), lit(c.name), lit(c.emoji), c.is_fixed, c.sort_order])};
    insert into public.items (id, space_id, name, emoji, default_unit, category_id, sort_order) values
      ${values(db.items, (i) => [lit(i.id), i.is_global ? "null" : space, lit(i.name), lit(i.emoji), lit(i.default_unit), lit(i.category_id), i.sort_order])};
    insert into public.bills (id, space_id, added_by, spent_on, total_paise, category_id, payment_mode, note, created_at, deleted_at) values
      ${values(db.bills, (b) => [lit(b.id), space, lit(b.added_by), lit(b.spent_on), b.total_paise, lit(b.category_id), lit(b.payment_mode), lit(b.note), lit(b.created_at), b.deleted ? "now()" : "null"].map((v) => v ?? "null"))};
    insert into public.space_budgets (space_id, amount_paise, include_fixed, effective_from) values
      ${values(db.budgets, (b) => [space, b.amount_paise ?? "null", b.include_fixed, lit(`${b.effective_from}-01`)])};
    insert into public.bill_items (bill_id, item_id, qty, unit, price_paise, created_at) values
      ${values(
        db.bills.flatMap((b) => b.items.map((l, i) => ({ ...l, bill_id: b.id, i }))),
        (l) => [lit(l.bill_id), lit(l.item_id), l.qty, lit(l.unit), l.price_paise ?? "null", `now() + interval '${l.i} seconds'`],
      )};
    commit;
  `);

  const fixture = {
    today,
    db,
    categories: rows(`public.space_categories(${space})`).map((r) => r.id),
    items: rows(`public.space_items(${space})`).map((r) => r.id),
    prices: rows(`public.item_last_price`).map(({ item_id, unit, unit_price_paise }) => ({ item_id, unit, unit_price_paise })),
    insights: [month, last].map((m) => json(`select public.get_month_insights(${space}, '${m}-01')`)),
    budgets: [month, last, shiftMonth(month, -3)].map((m) => json(`select public.get_budget(${space}, '${m}-01')`)),
    histories: histories.map((f) => ({
      filters: f,
      feed: json(`select public.space_history(${space}, '${f.month}-01', ${lit(f.member)}, ${lit(f.category)})`),
    })),
    searches: searches.map(({ q, names }) => ({
      q,
      names,
      feed: json(`select public.space_search(${space}, ${lit(q)}, array[${names.map(lit).join(",")}]::text[])`),
    })),
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  // One line per top-level key: small file, readable diffs.
  const body = Object.entries(fixture).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n");
  fs.writeFileSync(OUT, `{\n${body}\n}\n`);
  console.log(`✓ ${OUT}: ${db.bills.length} bills, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
} finally {
  try {
    docker(["rm", "-f", container]);
  } catch {
    // never started
  }
  await vite.close();
}
