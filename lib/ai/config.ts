// Server only. Which AI reads "Likh ke daalo", from env vars (see .env.example).
export const PROVIDERS = ["gemini", "anthropic"] as const;
export type ProviderName = (typeof PROVIDERS)[number];

export type AiConfig =
  | { ok: true; provider: ProviderName; model: string }
  /** `reason` is safe to log: it names env vars, never their values. */
  | { ok: false; status: 503; reason: string };

type Env = Record<string, string | undefined>;

const no = (reason: string): AiConfig => ({ ok: false, status: 503, reason });

/** Whose name the privacy page shows. Anthropic unless Gemini is the one set. */
export function namedProvider(env: Env = process.env): ProviderName {
  return env.LLM_PROVIDER?.trim() === "gemini" ? "gemini" : "anthropic";
}

export function getAiConfig(env: Env = process.env, forced?: ProviderName): AiConfig {
  const provider = forced ?? env.LLM_PROVIDER?.trim();
  if (!PROVIDERS.some((p) => p === provider)) return no("LLM_PROVIDER missing or unknown");

  // Gemini's free tier may use what people type to improve Google's products, so
  // production needs a deliberate yes (and the privacy page then says so).
  if (
    provider === "gemini" &&
    env.VERCEL_ENV === "production" &&
    env.ALLOW_GEMINI_IN_PRODUCTION?.trim() !== "true"
  ) {
    return no("gemini in production needs ALLOW_GEMINI_IN_PRODUCTION=true");
  }

  const modelVar = provider === "gemini" ? "GEMINI_MODEL" : "ANTHROPIC_MODEL";
  const keyVar = provider === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
  const model = env[modelVar]?.trim();
  if (!model) return no(`${modelVar} missing`);
  if (!env[keyVar]?.trim()) return no(`${keyVar} missing`);
  return { ok: true, provider: provider as ProviderName, model };
}
