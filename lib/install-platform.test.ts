import { describe, expect, it } from "vitest";
import { installMode, isIOS } from "./install-platform";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

describe("isIOS", () => {
  it("detects iPhone", () => expect(isIOS(IPHONE, "iPhone", 5)).toBe(true));
  it("detects iPadOS posing as a Mac", () => expect(isIOS(MAC, "MacIntel", 5)).toBe(true));
  it("does not flag a real Mac or Android", () => {
    expect(isIOS(MAC, "MacIntel", 0)).toBe(false);
    expect(isIOS(ANDROID, "Linux armv8l", 5)).toBe(false);
  });
});

describe("installMode", () => {
  const base = { standalone: false, dismissed: false, hasPrompt: false, ios: false };

  it("hides when installed or dismissed", () => {
    expect(installMode({ ...base, standalone: true, hasPrompt: true })).toBe("hidden");
    expect(installMode({ ...base, dismissed: true, ios: true })).toBe("hidden");
  });
  it("uses the browser prompt when available", () => {
    expect(installMode({ ...base, hasPrompt: true })).toBe("prompt");
  });
  it("shows the iPhone guide on iOS", () => {
    expect(installMode({ ...base, ios: true })).toBe("ios");
  });
  it("shows nothing on browsers that can't install", () => {
    expect(installMode(base)).toBe("hidden");
  });
});
