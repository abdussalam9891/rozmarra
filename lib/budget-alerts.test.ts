import { describe, expect, it, vi } from "vitest";
import { budgetPushPayload, newLevels, runBudgetAlerts, type BudgetAlertIO, type BudgetCandidate } from "./budget-alerts";

const home = (patch: Partial<BudgetCandidate> = {}): BudgetCandidate => ({
  space_id: "s1",
  month: "2026-12-01",
  amount_paise: 1_000_000,
  spent_paise: 850_000,
  sent: [],
  ...patch,
});
const TODAY = "2026-12-20"; // 12 days left including today

describe("newLevels", () => {
  it("levels reached and not sent yet", () => {
    expect(newLevels(home(), TODAY)).toEqual(["80"]);
    expect(newLevels(home({ sent: ["80"] }), TODAY)).toEqual([]);
    expect(newLevels(home({ spent_paise: 1_200_000, sent: ["80"] }), TODAY)).toEqual(["100"]);
  });

  it("nothing for a month that isn't today's (cron around midnight)", () => {
    expect(newLevels(home({ month: "2026-11-01" }), TODAY)).toEqual([]);
  });
});

describe("budgetPushPayload", () => {
  it("family-wide text with days left, in the phone's language", () => {
    expect(JSON.parse(budgetPushPayload("80", 12, "hinglish"))).toEqual({
      title: "Ghar ka budget",
      body: "Ghar ka budget 80% ho gaya · 12 din baaki",
      url: "/insights#budget",
      tag: "rz-budget",
    });
    expect(JSON.parse(budgetPushPayload("100", 1, "english")).body).toBe("The home budget is used up · last day");
    expect(JSON.parse(budgetPushPayload("pace", 20, "hindi")).body).toBe("घर का ख़र्च बजट से थोड़ा तेज़ चल रहा है · 20 दिन बाक़ी");
  });
});

function io(candidates: BudgetCandidate[], claimed: Record<string, string[]>): BudgetAlertIO & { sent: string[] } {
  const sent: string[] = [];
  return {
    sent,
    candidates: async () => candidates,
    claim: vi.fn(async (space: string) => claimed[space] ?? []),
    targets: async (space) => [
      { id: `${space}-a`, endpoint: "https://push.test/a", p256dh: "k", auth: "a", lang: "hinglish" },
      { id: `${space}-gone`, endpoint: "https://push.test/gone", p256dh: "k", auth: "g", lang: "english" },
    ],
    send: async (target, payload) => {
      if (target.id.endsWith("gone")) return false;
      sent.push(JSON.parse(payload).body);
      return true;
    },
  };
}

describe("runBudgetAlerts", () => {
  it("records all new levels, pushes only the most serious, drops gone phones", async () => {
    // 5 Dec, ₹9,000 of ₹10,000: 80% and pace at once.
    const x = io([home({ spent_paise: 900_000 })], { s1: ["80", "pace"] });
    const res = await runBudgetAlerts(x, "2026-12-05");
    expect(x.claim).toHaveBeenCalledWith("s1", "2026-12-01", ["80", "pace"]);
    expect(x.sent).toEqual(["Ghar ka budget 80% ho gaya · 27 din baaki"]);
    expect(res).toEqual({ homes: 1, sent: 1, gone: ["s1-gone"] });
  });

  it("sends nothing when another run already claimed it", async () => {
    const x = io([home()], {});
    expect(await runBudgetAlerts(x, TODAY)).toEqual({ homes: 0, sent: 0, gone: [] });
    expect(x.sent).toEqual([]);
  });

  it("skips homes with nothing new without claiming", async () => {
    const x = io([home({ spent_paise: 100 })], {});
    await runBudgetAlerts(x, TODAY);
    expect(x.claim).not.toHaveBeenCalled();
  });
});
