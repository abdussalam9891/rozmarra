// Server only. In production only with ALLOW_GEMINI_IN_PRODUCTION=true (config.ts).
import { GoogleGenAI } from "@google/genai";
import { AiError, AiQuotaUsedUp, AiRateLimited, retryAfterFromHeaders } from "../errors";
import { outputSchema, systemPrompt, userPrompt } from "../prompt";
import type { ExpenseProvider } from "../provider";
import { checkItems } from "../validate";

const asText = (body: unknown) => (typeof body === "string" ? body : (JSON.stringify(body) ?? ""));

/**
 * A 429 for the day, not for the minute. The Interactions API says
 * { error: { code: "quota_exceeded" } }; Google's older error format names a
 * "...PerDay..." quota. ("rate_limit_exceeded" is the per-minute one.)
 */
export function isDailyQuota(body: unknown): boolean {
  return /"code"\s*:\s*"quota_exceeded"|"quotaId"\s*:\s*"[^"]*PerDay/i.test(asText(body));
}

/** Gemini puts the wait in the error body: { details: [{ retryDelay: "12s" }] }. */
export function retryDelayFromBody(body: unknown): number | null {
  const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(asText(body));
  return m ? Math.ceil(Number(m[1]) * 1000) : null;
}

export function geminiProvider(model: string): ExpenseProvider {
  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return {
    async parseExpenses(text, categories, todayIST, signal) {
      let json: string | undefined;
      try {
        const res = await client.interactions.create(
          {
            model,
            system_instruction: systemPrompt(categories, todayIST),
            input: userPrompt(text),
            // Google keeps interactions by default.
            store: false,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: outputSchema(categories),
            },
          },
          // Retries are done once, in askAi.
          { signal, maxRetries: 0 },
        );
        json = res.output_text;
      } catch (err) {
        // The SDK doesn't export its Interactions error class, so this reads the fields it documents.
        const e = err as { status?: unknown; headers?: unknown; error?: unknown; body?: unknown };
        if (e.status === 429) {
          if (isDailyQuota(e.error) || isDailyQuota(e.body)) throw new AiQuotaUsedUp();
          const headers = e.headers instanceof Headers ? e.headers : undefined;
          throw new AiRateLimited(
            retryAfterFromHeaders(headers) ?? retryDelayFromBody(e.error) ?? retryDelayFromBody(e.body),
          );
        }
        throw new AiError(typeof e.status === "number" ? `http_${e.status}` : "network");
      }
      return checkItems(json, text, todayIST);
    },
  };
}
