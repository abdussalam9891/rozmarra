import { afterEach, describe, expect, it, vi } from "vitest";
import { isSoloHome, shouldShowFamilyCard } from "./family-card";
import { familyCardShown, markFamilyCardShown } from "./family-card-storage";

const home = { firstSave: true, memberCount: 1, spaceName: "Salam Family", alreadyShown: false };

describe("shouldShowFamilyCard", () => {
  it("shows after the first save in a one-member family home", () => {
    expect(shouldShowFamilyCard(home)).toBe(true);
  });

  it.each([
    ["a later save", { firstSave: false }],
    ["2 members", { memberCount: 2 }],
    ["an unknown member count", { memberCount: 0 }],
    ["a solo home", { spaceName: "Mera hisaab" }],
    ["already shown here", { alreadyShown: true }],
  ])("stays away: %s", (_, patch) => {
    expect(shouldShowFamilyCard({ ...home, ...patch })).toBe(false);
  });
});

it("recognises a solo home in every language", () => {
  for (const name of ["Mera hisaab", "My expenses", "मेरा हिसाब", " mera HISAAB "]) {
    expect(isSoloHome(name), name).toBe(true);
  }
  expect(isSoloHome("Mera hisaab ghar")).toBe(false);
});

describe("remembering it on this phone", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is kept per home", () => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    markFamilyCardShown("home-a");
    expect(familyCardShown("home-a")).toBe(true);
    expect(familyCardShown("home-b")).toBe(false);
  });

  it("survives blocked storage", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => markFamilyCardShown("home-a")).not.toThrow();
    expect(familyCardShown("home-a")).toBe(false);
  });
});
