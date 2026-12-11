// Server only.
import type { ISODate } from "@/lib/dates";
import type { CategoryKey } from "@/lib/parse/categories";
import { isLongText, type AiItems } from "@/lib/parse/types";
import type { AiConfig } from "./config";
import { AiError, AiQuotaUsedUp, AiRateLimited } from "./errors";
import { isQuotaUsedUp, markQuotaUsedUp } from "./quota";

/** One AI request, all included: the first try, the wait and the retry. */
export const aiTimeoutMs = (text: string) => (isLongText(text) ? 20_000 : 10_000);

export interface ExpenseProvider {
  /** Checked items, or throws AiError / AiRateLimited. One request, no retries. */
  parseExpenses(
    text: string,
    categories: readonly CategoryKey[],
    todayIST: ISODate,
    signal: AbortSignal,
  ): Promise<AiItems>;
}

/** SDKs are loaded on first use, so only the chosen one is. */
export async function getProvider(config: Extract<AiConfig, { ok: true }>): Promise<ExpenseProvider> {
  return config.provider === "gemini"
    ? (await import("./providers/gemini")).geminiProvider(config.model)
    : (await import("./providers/anthropic")).anthropicProvider(config.model);
}

/** How long to wait before the one retry; null when trying again won't help. */
function retryWait(err: unknown): number | null {
  if (err instanceof AiRateLimited) return err.retryAfterMs ?? 1000;
  // Briefly overloaded: 503 at Gemini, 529 at Anthropic.
  if (err instanceof AiError && (err.code === "http_503" || err.code === "http_529")) return 1000;
  return null;
}

/** Asks the provider, with a time limit and one retry (429 or overloaded) if the wait fits in it. */
export async function askAi(
  provider: ExpenseProvider,
  text: string,
  categories: readonly CategoryKey[],
  todayIST: ISODate,
  timeoutMs = aiTimeoutMs(text),
): Promise<AiItems> {
  if (isQuotaUsedUp()) throw new AiQuotaUsedUp();
  const deadline = Date.now() + timeoutMs;
  const signal = AbortSignal.timeout(timeoutMs);
  // Even if an SDK is slow to notice the signal, nobody waits longer than this.
  const tooLate = new Promise<never>((_, reject) =>
    signal.addEventListener("abort", () => reject(new AiError("timeout"))),
  );
  tooLate.catch(() => undefined);
  const ask = async () => {
    try {
      return await Promise.race([provider.parseExpenses(text, categories, todayIST, signal), tooLate]);
    } catch (err) {
      if (err instanceof AiQuotaUsedUp) markQuotaUsedUp();
      throw signal.aborted ? new AiError("timeout") : err;
    }
  };
  try {
    return await ask();
  } catch (err) {
    const wait = retryWait(err);
    if (wait === null || Date.now() + wait >= deadline) throw err;
    await new Promise((r) => setTimeout(r, wait));
    return ask();
  }
}
