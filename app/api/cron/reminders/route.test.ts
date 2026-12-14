import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const createClient = vi.fn(() => ({ rpc }));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("web-push", () => ({ default: { setVapidDetails: vi.fn(), sendNotification: vi.fn() } }));

const { GET } = await import("./route");

const SECRET_KEY = "sb_secret_0123456789abcdefghij";
const CRON_SECRET = "cron-secret-0123456789";
const call = (auth: string | null = `Bearer ${CRON_SECRET}`) =>
  GET(new Request("https://app.test/api/cron/reminders", { headers: auth ? { authorization: auth } : {} }));

let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", SECRET_KEY);
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
  // Push not configured: only the purge runs.
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "");
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  vi.stubEnv("VAPID_SUBJECT", "");
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  errors.mockRestore();
});

describe("cron route without SUPABASE_SECRET_KEY", () => {
  beforeEach(() => vi.stubEnv("SUPABASE_SECRET_KEY", ""));

  it("fails loudly: logs an error naming the variable and returns 500", async () => {
    const res = await call();
    expect(res.status).toBe(500);
    expect(errors).toHaveBeenCalledTimes(1);
    const line = String(errors.mock.calls[0][0]);
    expect(line).toContain("SUPABASE_SECRET_KEY");
    expect(line).toContain("NOT being purged");
  });

  it("never logs a secret's value", async () => {
    await call();
    expect(String(errors.mock.calls[0][0])).not.toContain(CRON_SECRET);
  });

  it("doesn't try to reach the database", async () => {
    await call();
    expect(createClient).not.toHaveBeenCalled();
  });

  it("refuses a caller without the cron secret, without logging", async () => {
    const res = await call("Bearer wrong-secret-0123456789");
    expect(res.status).toBe(401);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe("cron route, configured", () => {
  it("purges and skips reminders when push isn't configured", async () => {
    rpc.mockResolvedValueOnce({ data: 3, error: null });
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      purge: { removed: 3, batches: 1, done: true },
      reminders: { skipped: "push not configured" },
      budget: { skipped: "push not configured" },
    });
    expect(rpc).toHaveBeenCalledWith("purge_deleted_bills", { p_limit: 500 });
  });

  it("logs and returns 500 when the purge fails", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const res = await call();
    expect(res.status).toBe(500);
    expect(errors).toHaveBeenCalledWith("purge_deleted_bills failed", { message: "boom" });
  });

  it("with push: sends the reminders and the budget alerts", async () => {
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U");
    vi.stubEnv("VAPID_PRIVATE_KEY", "UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls");
    vi.stubEnv("VAPID_SUBJECT", "mailto:test@rozmarra.test");
    rpc.mockImplementation(async (name: string) => {
      if (name === "purge_deleted_bills") return { data: 0, error: null };
      if (name === "reminder_targets") return { data: [], error: null };
      if (name === "budget_alert_candidates") return { data: [], error: null };
      return { data: null, error: { message: `unexpected ${name}` } };
    });
    const res = await call();
    expect(res.status).toBe(200);
    expect((await res.json()).budget).toEqual({ homes: 0, sent: 0, removed: 0 });
    expect(rpc).toHaveBeenCalledWith("budget_alert_candidates");
  });

  it("rejects a wrong secret", async () => {
    const res = await call("Bearer nope");
    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
});
