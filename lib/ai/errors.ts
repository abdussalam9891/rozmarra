/**
 * AI failures as short codes. A provider's own error message may quote the
 * request, so it is never kept, shown or logged.
 */
export class AiError extends Error {
  constructor(readonly code: "timeout" | "refused" | "bad_output" | `http_${number}` | "network") {
    super(code);
    this.name = "AiError";
  }
}

/** HTTP 429, with how long the provider asked us to wait (null: it didn't say). */
export class AiRateLimited extends Error {
  constructor(readonly retryAfterMs: number | null) {
    super("rate_limited");
    this.name = "AiRateLimited";
  }
}

/** HTTP 429 because the day's quota is gone: waiting a few seconds won't help. */
export class AiQuotaUsedUp extends Error {
  constructor() {
    super("daily_quota");
    this.name = "AiQuotaUsedUp";
  }
}

/** A safe code for log_app_error: never the message of an unknown error. */
export function aiErrorCode(err: unknown): string {
  if (err instanceof AiError) return err.code;
  if (err instanceof AiRateLimited) return "rate_limited";
  if (err instanceof AiQuotaUsedUp) return "daily_quota";
  return "unexpected";
}

/** "retry-after" in seconds, or "retry-after-ms". */
export function retryAfterFromHeaders(headers: Headers | undefined): number | null {
  const ms = Number(headers?.get("retry-after-ms") ?? NaN);
  if (Number.isFinite(ms) && ms >= 0) return ms;
  const raw = headers?.get("retry-after");
  const s = raw ? Number(raw) : NaN;
  return Number.isFinite(s) && s >= 0 ? s * 1000 : null;
}
