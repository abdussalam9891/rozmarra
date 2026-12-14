import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_PATHS, DEMO_PATHS, isDemoPath } from "@/lib/paths";

const createServerClient = vi.hoisted(() => vi.fn(() => ({ auth: { getClaims: async () => ({ data: null }) } })));
vi.mock("@supabase/ssr", () => ({ createServerClient }));

describe("proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    createServerClient.mockClear();
  });

  async function visit(path: string) {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    const { updateSession } = await import("@/lib/supabase/proxy");
    return updateSession(new NextRequest(`https://rozmarra.test${path}`));
  }

  it.each([...Object.values(DEMO_PATHS), "/demo/history/x/edit", "/demo/settings"])("%s is public and never touches Supabase", async (path) => {
    expect((await visit(path)).headers.get("location")).toBeNull();
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it.each([...Object.values(APP_PATHS), "/demonstration"])("%s still needs a login", async (path) => {
    expect((await visit(path)).headers.get("location")).toContain("/login");
    expect(createServerClient).toHaveBeenCalled();
  });
});

describe("demo code", () => {
  /** Every project file reachable from `entry`, skipping type-only imports. */
  function reachable(entry: string, seen = new Set<string>()): Set<string> {
    const file = ["", ".ts", ".tsx", "/index.ts"].map((ext) => entry + ext).find((f) => {
      try {
        return readFileSync(f).length >= 0;
      } catch {
        return false;
      }
    });
    if (!file || seen.has(file)) return seen;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    for (const [, clause, from] of code.matchAll(/^(?:import|export)\s([^;]*?)from "([^"]+)";/gm)) {
      if (clause.startsWith("type ")) continue;
      if (from.startsWith("@/")) reachable(from.slice(2), seen);
      else if (from.startsWith(".")) reachable(join(dirname(file), from).replaceAll("\\", "/"), seen);
    }
    return seen;
  }

  it("cannot reach Supabase, server actions or the offline queue's storage", () => {
    const files = ["app/demo/layout.tsx", "app/demo/(tabs)/layout.tsx", "components/demo/demo-screens.tsx"].flatMap((f) => [...reachable(f)]);
    expect(files).toContain("components/add/add-bill-form.tsx");
    expect(files).toContain("components/history/bill-detail-sheet.tsx");
    expect(files).toContain("components/budget/budget-settings.tsx");
    const forbidden = /lib\/supabase\/|lib\/actions\/|offline\/(client|idb-store)|real-backend/;
    expect(files.filter((f) => forbidden.test(f))).toEqual([]);
    for (const f of files) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/"use server"|localStorage|indexedDB|\bfetch\(/);
    }
  });
});

describe("service worker", () => {
  it("leaves /demo to the browser, and still handles the app's pages", () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    const self = {
      location: { origin: "https://rozmarra.test" },
      addEventListener: (type: string, fn: (e: unknown) => void) => (listeners[type] = fn),
    };
    const caches = { open: vi.fn(async () => ({ put: vi.fn(), match: vi.fn() })) };
    const fetch = vi.fn(async () => ({ ok: false }));
    new Function("self", "caches", "fetch", readFileSync("public/sw.js", "utf8"))(self, caches, fetch);

    const handles = (path: string) => {
      const respondWith = vi.fn();
      const request = { method: "GET", mode: "navigate", url: `https://rozmarra.test${path}` };
      listeners.fetch({ request, respondWith });
      return respondWith.mock.calls.length > 0;
    };
    for (const p of Object.values(DEMO_PATHS)) expect(handles(p), p).toBe(false);
    for (const p of Object.values(APP_PATHS)) expect(handles(p), p).toBe(true);
  });
});

it("isDemoPath matches only the demo", () => {
  expect(["/demo", "/demo/history"].every(isDemoPath)).toBe(true);
  expect(["/", "/add", "/demonstration"].some(isDemoPath)).toBe(false);
});
