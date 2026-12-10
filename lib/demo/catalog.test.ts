import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { z } from "zod";
import { DEMO_CATEGORIES, DEMO_ITEMS } from "./catalog";

const sql = readFileSync("supabase/migrations/20261206183144_seed_globals.sql", "utf8");

it("has exactly the built-in categories of the seed migration", () => {
  const rows = [...sql.matchAll(/\(null, '([^']+)', +'([^']+)', (true|false), +(\d+)\)/g)];
  expect(DEMO_CATEGORIES.map((c) => [c.name, c.emoji, String(c.is_fixed), String(c.sort_order)])).toEqual(
    rows.map((r) => r.slice(1)),
  );
});

it("has exactly the starter items of the seed migration", () => {
  const rows = [...sql.matchAll(/^ {2}\('([^']+)', +'([^']+)', +'([a-z]+)', +'([^']+)', +(\d+)\)/gm)];
  const categoryName = (id: string | null) => DEMO_CATEGORIES.find((c) => c.id === id)?.name;
  expect(
    DEMO_ITEMS.map((i) => [i.name, i.emoji, i.default_unit, categoryName(i.category_id), String(i.sort_order)]),
  ).toEqual(rows.map((r) => r.slice(1)));
});

it("uses valid, unique ids", () => {
  const ids = [...DEMO_CATEGORIES, ...DEMO_ITEMS].map((x) => x.id);
  expect(new Set(ids).size).toBe(51);
  for (const id of ids) expect(z.uuid().safeParse(id).success, id).toBe(true);
});
