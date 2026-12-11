// Server only. The production provider.
import Anthropic from "@anthropic-ai/sdk";
import { AiError, AiRateLimited, retryAfterFromHeaders } from "../errors";
import { outputSchema, systemPrompt, userPrompt } from "../prompt";
import type { ExpenseProvider } from "../provider";
import { checkItems } from "../validate";

export function anthropicProvider(model: string): ExpenseProvider {
  // Retries are done once, in askAi.
  const client = new Anthropic({ maxRetries: 0 });
  return {
    async parseExpenses(text, categories, todayIST, signal) {
      let res: Anthropic.Message;
      try {
        res = await client.messages.create(
          {
            model,
            max_tokens: 8000,
            system: systemPrompt(categories, todayIST),
            messages: [{ role: "user", content: userPrompt(text) }],
            // A short extraction: low effort keeps it well inside the time limit.
            output_config: { effort: "low", format: { type: "json_schema", schema: outputSchema(categories) } },
          },
          { signal },
        );
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) throw new AiRateLimited(retryAfterFromHeaders(err.headers));
        if (err instanceof Anthropic.APIConnectionError) throw new AiError("network");
        if (err instanceof Anthropic.APIError && err.status) throw new AiError(`http_${err.status}`);
        throw new AiError("network");
      }
      if (res.stop_reason === "refusal") throw new AiError("refused");
      if (res.stop_reason === "max_tokens") throw new AiError("bad_output");
      const json = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      return checkItems(json, text, todayIST);
    },
  };
}
