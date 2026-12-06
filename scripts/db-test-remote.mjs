#!/usr/bin/env node
/**
 * Run the pgTAP tests in supabase/tests/database/*.test.sql against the LINKED
 * Supabase project without Docker (`supabase test db` needs Docker even for remote).
 *
 * How it stays safe:
 *   Each test file already runs inside BEGIN ... ROLLBACK. This script drops the
 *   file's final `select * from finish(); rollback;` and instead ends the
 *   transaction with a deliberate RAISE EXCEPTION that carries the pgTAP summary.
 *   An aborted transaction cannot commit, so no test data can ever be left behind.
 *
 * Usage:
 *   npm run db:test:remote             # run against the linked project
 *   npm run db:test:remote -- --dry-run  # only print the wrapped SQL
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dryRun = process.argv.includes("--dry-run");
const testsDir = path.join("supabase", "tests", "database");
const files = fs
  .readdirSync(testsDir)
  .filter((f) => f.endsWith(".test.sql"))
  .sort();

if (files.length === 0) {
  console.error(`No *.test.sql files in ${testsDir}`);
  process.exit(1);
}

function wrap(sql, file) {
  const planMatch = /^select plan\((\d+)\);/m.exec(sql);
  if (!planMatch) throw new Error(`${file}: no "select plan(N);" line`);
  const planned = Number(planMatch[1]);

  const finishAt = sql.search(/^select \* from finish\(\);\s*$/m);
  if (finishAt === -1) throw new Error(`${file}: no "select * from finish();" line`);

  const body = sql.slice(0, finishAt);
  const footer = `
reset role;
-- Abort on purpose, carrying the pgTAP summary in the error message.
do $tap$
declare v_failed int; v_ran int; v_diag text;
begin
  v_failed := num_failed();
  v_ran    := _get('curr_test');
  select string_agg(f, ' | ') into v_diag from finish() f;
  raise exception 'TAP_RESULTS ran=% failed=% planned=${planned} diag=[%]',
    v_ran, v_failed, coalesce(v_diag, 'none');
end $tap$;
`;
  return { sql: body + footer, planned };
}

let allPassed = true;

for (const file of files) {
  const source = fs.readFileSync(path.join(testsDir, file), "utf8");
  const { sql, planned } = wrap(source, file);

  if (dryRun) {
    console.log(`-- ===== ${file} (planned ${planned}) =====\n${sql}`);
    continue;
  }

  const tmp = path.join(os.tmpdir(), `rozmarra-${process.pid}-${file}`);
  fs.writeFileSync(tmp, sql);
  try {
    const res = spawnSync(
      "npx",
      ["supabase", "db", "query", "--remote", "--yes", "-f", `"${tmp}"`],
      { encoding: "utf8", shell: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    const out = `${res.stdout ?? ""}${res.stderr ?? ""}`;
    const m = /TAP_RESULTS ran=(\d+) failed=(\d+) planned=(\d+) diag=\[([^\]]*)\]/.exec(out);
    if (!m) {
      allPassed = false;
      console.error(`✗ ${file}: test run errored before finishing:\n${out.slice(-2000)}`);
      continue;
    }
    const [, ran, failed, plan, diag] = m;
    const ok = failed === "0" && ran === plan;
    allPassed &&= ok;
    console.log(
      `${ok ? "✓" : "✗"} ${file}: ran ${ran}/${plan}, failed ${failed}` +
        (diag !== "none" ? `\n  ${diag}` : ""),
    );
    if (!ok) {
      console.log("  Run the file locally (npm run db:test with Docker) for per-assertion output.");
    }
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

process.exit(allPassed ? 0 : 1);
