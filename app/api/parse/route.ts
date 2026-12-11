import { z } from "zod";
import { getAiConfig } from "@/lib/ai/config";
import { aiErrorCode } from "@/lib/ai/errors";
import { askAi, getProvider } from "@/lib/ai/provider";
import { isQuotaUsedUp } from "@/lib/ai/quota";
import { logAppErrorAction } from "@/lib/actions/spaces";
import { todayIST } from "@/lib/dates";
import { CATEGORY_KEYS } from "@/lib/parse/categories";
import { parsePipeline, rulesOnly } from "@/lib/parse/pipeline";
import { parseWithRules } from "@/lib/parse/rules";
import { MAX_TEXT, type ParseResult } from "@/lib/parse/types";
import { getSessionUser } from "@/lib/spaces";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// More than the AI's longest time limit (20 s).
export const maxDuration = 30;

const bodySchema = z.object({ text: z.string().trim().min(1).max(MAX_TEXT) });

const reply = (body: ParseResult | { error: string }, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * "Likh ke daalo": reads typed expenses. Saves nothing; the user checks the
 * cards first. The text is never stored or logged, here or in error reports.
 */
export async function POST(request: Request) {
  if (!(await getSessionUser())) return reply({ error: "login" }, 401);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply({ error: "invalid" }, 400);
  const { text } = body.data;
  const today = todayIST();

  // The phone runs the rules too, but the server doesn't take its word for it.
  const rules = parseWithRules(text, today);
  if (rules.complete) return reply({ items: rules.items, failed: false, missed: 0 });

  const config = getAiConfig();
  if (!config.ok) {
    console.error("ai parse: not configured:", config.reason);
    await logAppErrorAction("ai.parse.config", config.reason);
    return reply({ error: "unavailable" }, config.status);
  }

  const fallback = { ...rulesOnly(rules, today), failed: true };
  // Before the person's own limit: a skipped AI call shouldn't use up one of their 30.
  if (isQuotaUsedUp()) return reply(fallback);

  const supabase = await createClient();
  const { error: quotaError } = await supabase.rpc("consume_ai_parse");
  if (quotaError) {
    // 42501 = today's limit reached: expected, so not an error report.
    if (quotaError.code !== "42501") await logAppErrorAction("ai.parse.quota", quotaError.code || "unknown");
    return reply(fallback);
  }

  try {
    const provider = await getProvider(config);
    return reply(await parsePipeline(text, today, () => askAi(provider, text, CATEGORY_KEYS, today)));
  } catch (err) {
    await logAppErrorAction("ai.parse", `${config.provider} ${aiErrorCode(err)}`);
    return reply(fallback);
  }
}
