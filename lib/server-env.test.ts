import { describe, expect, it } from "vitest";
import { cronEnvBuildCheck, cronEnvProblems } from "./server-env";

const full = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_0123456789abcdefghij",
  CRON_SECRET: "cron-secret-0123456789",
};

describe("cronEnvProblems", () => {
  it("is empty when everything is set", () => {
    expect(cronEnvProblems(full)).toEqual([]);
  });

  it("names what is missing or too short, never values", () => {
    expect(cronEnvProblems({ ...full, SUPABASE_SECRET_KEY: undefined, CRON_SECRET: "short" })).toEqual([
      "SUPABASE_SECRET_KEY",
      "CRON_SECRET",
    ]);
  });
});

describe("cronEnvBuildCheck", () => {
  it("passes a production build with both secrets", () => {
    expect(cronEnvBuildCheck({ ...full, VERCEL_ENV: "production" })).toEqual({ level: "ok", message: null });
  });

  it("fails a production build without SUPABASE_SECRET_KEY, saying what to do", () => {
    const check = cronEnvBuildCheck({ ...full, SUPABASE_SECRET_KEY: "", VERCEL_ENV: "production" });
    expect(check.level).toBe("fail");
    expect(check.message).toContain("SUPABASE_SECRET_KEY is missing");
    expect(check.message).toContain("Vercel");
  });

  it("fails a production build without CRON_SECRET", () => {
    const check = cronEnvBuildCheck({ ...full, CRON_SECRET: undefined, VERCEL_ENV: "production" });
    expect(check.level).toBe("fail");
    expect(check.message).toContain("CRON_SECRET is missing");
  });

  it("names both when both are missing", () => {
    const check = cronEnvBuildCheck({ NEXT_PUBLIC_SUPABASE_URL: full.NEXT_PUBLIC_SUPABASE_URL, VERCEL_ENV: "production" });
    expect(check.message).toContain("SUPABASE_SECRET_KEY and CRON_SECRET are missing");
  });

  it("only warns on preview and local builds", () => {
    expect(cronEnvBuildCheck({ ...full, SUPABASE_SECRET_KEY: "", VERCEL_ENV: "preview" }).level).toBe("warn");
    expect(cronEnvBuildCheck({ ...full, CRON_SECRET: "" }).level).toBe("warn");
  });

  it("leaves the Supabase URL to the app's own check", () => {
    expect(cronEnvBuildCheck({ ...full, NEXT_PUBLIC_SUPABASE_URL: undefined, VERCEL_ENV: "production" }).level).toBe("ok");
  });
});
