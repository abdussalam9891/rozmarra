// Server only. Development only: config.ts refuses it in production.
import { GoogleGenAI } from "@google/genai";
import { AiError, AiRateLimited, retryAfterFromHeaders } from "../errors";
import { outputSchema, systemPrompt, userPrompt } from "../prompt";
import type { ExpenseProvider } from "../provider";
import { checkItems } from "../validate";

/** Gemini puts the wait in the error body: { details: [{ retryDelay: "12s" }] }. */
export function retryDelayFromBody(body: unknown): number | null {
  const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(typeof body === "string" ? body : (JSON.stringify(body) ?? ""));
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
