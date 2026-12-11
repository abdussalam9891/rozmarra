// Server only.
import type { ISODate } from "@/lib/dates";
import type { CategoryKey } from "@/lib/parse/categories";
import type { ParsedItems } from "@/lib/parse/types";
import type { AiConfig } from "./config";
import { AiError, AiRateLimited } from "./errors";

/** One AI request, all included: the first try, the wait and the retry. */
export const AI_TIMEOUT_MS = 10_000;

export interface ExpenseProvider {
  /** Checked items, or throws AiError / AiRateLimited. One request, no retries. */
  parseExpenses(
    text: string,
    categories: readonly CategoryKey[],
    todayIST: ISODate,
    signal: AbortSignal,
  ): Promise<ParsedItems>;
}

/** SDKs are loaded on first use, so only the chosen one is. */
export async function getProvider(config: Extract<AiConfig, { ok: true }>): Promise<ExpenseProvider> {
  return config.provider === "gemini"
    ? (await import("./providers/gemini")).geminiProvider(config.model)
    : (await import("./providers/anthropic")).anthropicProvider(config.model);
}

/** Asks the provider, with a 10 s limit and one retry after a 429 if the wait fits in it. */
export async function askAi(
  provider: ExpenseProvider,
  text: string,
  categories: readonly CategoryKey[],
  todayIST: ISODate,
  timeoutMs = AI_TIMEOUT_MS,
): Promise<ParsedItems> {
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
      throw signal.aborted ? new AiError("timeout") : err;
    }
  };
  try {
    return await ask();
  } catch (err) {
    if (!(err instanceof AiRateLimited)) throw err;
    const wait = err.retryAfterMs ?? 1000;
    if (Date.now() + wait >= deadline) throw err;
    await new Promise((r) => setTimeout(r, wait));
    return ask();
  }
}
