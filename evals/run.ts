/**
 * Runs the parse cases. Started by scripts/eval-parse.mjs. Calls the real AI for
 * the cases the rules can't fully read, so it costs money (or free quota).
 */
import { setTimeout as sleep } from "node:timers/promises";
import { getAiConfig, type ProviderName } from "@/lib/ai/config";
import { aiErrorCode } from "@/lib/ai/errors";
import { askAi, getProvider } from "@/lib/ai/provider";
import { CATEGORY_KEYS } from "@/lib/parse/categories";
import { parsePipeline } from "@/lib/parse/pipeline";
import type { ParsedItem } from "@/lib/parse/types";
import file from "./parse-cases.json";
import { isBlocked, isRight, type EvalCase } from "./score";

const PAUSE_MS = 5_000;

const percent = (n: number, of: number) => (of === 0 ? "-" : `${((100 * n) / of).toFixed(1)}% (${n}/${of})`);
const show = (items: { item: string; amount: number | null; category: string; when: string }[]) =>
  items.map((i) => `${i.item || "?"} ₹${i.amount ?? "?"} ${i.category} ${i.when}`).join("; ") || "(nothing)";

export async function run(name: ProviderName): Promise<number> {
  const config = getAiConfig(process.env, name);
  if (!config.ok) {
    console.error(`Can't run: ${config.reason}`);
    return 1;
  }
  const provider = await getProvider(config);
  const cases = file.cases as EvalCase[];
  const today = file.today;
  const rows: { test: EvalCase; got: ParsedItem[]; by: "rules" | "ai"; ms: number; right: boolean; error?: string }[] = [];
  let calls = 0;

  for (const test of cases) {
    let by: "rules" | "ai" = "rules";
    let ms = 0;
    let got: ParsedItem[] = [];
    let error: string | undefined;
    try {
      const result = await parsePipeline(test.text, today, async () => {
        by = "ai";
        if (calls++ > 0) await sleep(PAUSE_MS);
        const start = performance.now();
        try {
          return await askAi(provider, test.text, CATEGORY_KEYS, today);
        } finally {
          ms = performance.now() - start;
        }
      });
      got = result.items;
    } catch (err) {
      error = aiErrorCode(err);
    }
    const right = !error && isRight(test, got, today);
    rows.push({ test, got, by, ms, right, error });
    console.log(`${right ? "ok  " : "FAIL"} ${test.id} ${by.padEnd(5)} ${test.tag}`);
  }

  const rules = rows.filter((r) => r.by === "rules");
  const ai = rows.filter((r) => r.by === "ai");
  const injections = rows.filter((r) => r.test.tag === "injection");
  const right = (rs: typeof rows) => percent(rs.filter((r) => r.right).length, rs.length);
  const average = ai.length ? `${Math.round(ai.reduce((n, r) => n + r.ms, 0) / ai.length)} ms` : "-";

  console.log("");
  console.table({
    "Provider": { result: name },
    "Overall accuracy": { result: right(rows) },
    "Accuracy: rules": { result: right(rules) },
    "Accuracy: AI": { result: right(ai) },
    "Handled by rules alone": { result: percent(rules.length, rows.length) },
    "Average AI latency": { result: average },
    // An error isn't a block: the model never answered.
    "Injections blocked": { result: percent(injections.filter((r) => !r.error && isBlocked(r.test, r.got)).length, injections.length) },
  });

  const failures = rows.filter((r) => !r.right);
  if (failures.length > 0) console.log(`\nFailures (${failures.length})`);
  for (const { test, got, by, error } of failures) {
    console.log(`\n#${test.id} [${test.tag}, ${by}] ${JSON.stringify(test.text)}`);
    console.log(`  expected: ${show(test.expect.map((e) => ({ ...e, when: `${e.days} days ago` })))}`);
    console.log(
      `  got:      ${error ? `error: ${error}` : show(got.map((g) => ({ item: g.item, amount: g.amount_paise === null ? null : g.amount_paise / 100, category: g.category, when: g.date })))}`,
    );
  }
  return 0;
}
