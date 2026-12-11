import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CATEGORY_KEYS } from "@/lib/parse/categories";
import { AiError, AiQuotaUsedUp, AiRateLimited } from "../errors";
import { geminiProvider } from "./gemini";

// The real SDK on a fake network: checks that its errors carry what we read from them.
const answer = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test");
  vi.stubGlobal("fetch", answer);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  answer.mockReset();
});

const ask = (status: number, body: object, headers: Record<string, string> = {}) => {
  answer.mockImplementation(async () =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } }),
  );
  return geminiProvider("test-model").parseExpenses("gift 300", CATEGORY_KEYS, "2026-12-11", AbortSignal.timeout(5000));
};

it("tells a used-up day from a busy minute, and never retries by itself", async () => {
  await expect(ask(429, { error: { code: "quota_exceeded", message: "daily" } })).rejects.toThrow(AiQuotaUsedUp);
  expect(answer).toHaveBeenCalledTimes(1);
  const minute = ask(429, { error: { code: "rate_limit_exceeded", message: "minute" } }, { "retry-after": "2" });
  await expect(minute).rejects.toMatchObject({ name: "AiRateLimited", retryAfterMs: 2000 });
  await expect(minute).rejects.toThrow(AiRateLimited);
  expect(answer).toHaveBeenCalledTimes(2);
});

it("reports other errors as a bare code, without the message", async () => {
  const err = await ask(503, { error: { code: "unavailable", message: "gift 300" } }).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(AiError);
  expect((err as AiError).message).toBe("http_503");
});
