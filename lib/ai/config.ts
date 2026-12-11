// Server only. Which AI reads "Likh ke daalo", from env vars (see .env.example).
export const PROVIDERS = ["gemini", "anthropic"] as const;
export type ProviderName = (typeof PROVIDERS)[number];

export type AiConfig =
  | { ok: true; provider: ProviderName; model: string }
  /** `reason` is safe to log: it names env vars, never their values. */
  | { ok: false; status: 503; reason: string };

type Env = Record<string, string | undefined>;

const no = (reason: string): AiConfig => ({ ok: false, status: 503, reason });

export function getAiConfig(env: Env = process.env, forced?: ProviderName): AiConfig {
  const provider = forced ?? env.LLM_PROVIDER?.trim();
  if (!PROVIDERS.some((p) => p === provider)) return no("LLM_PROVIDER missing or unknown");

  // Gemini's free tier may use prompts for training, so a family's text must never reach it.
  if (provider === "gemini" && env.VERCEL_ENV === "production") return no("gemini is not allowed in production");

  const modelVar = provider === "gemini" ? "GEMINI_MODEL" : "ANTHROPIC_MODEL";
  const keyVar = provider === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
  const model = env[modelVar]?.trim();
  if (!model) return no(`${modelVar} missing`);
  if (!env[keyVar]?.trim()) return no(`${keyVar} missing`);
  return { ok: true, provider: provider as ProviderName, model };
}
