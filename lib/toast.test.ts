import { describe, expect, it } from "vitest";
import {
  DELETED_HINT_TIMES,
  dismissesToasts,
  SCROLL_DISMISS_PX,
  showDeletedHint,
  takeDeletedHint,
  TOAST_MS,
  toastHasUndo,
} from "./toast";

describe("toast timings", () => {
  it("saved 2 s, saved offline 4 s, deleted 4 s, other info 3 s", () => {
    expect(TOAST_MS.saved).toBe(2_000);
    expect(TOAST_MS.savedOffline).toBe(4_000);
    expect(TOAST_MS.deleted).toBe(4_000);
    expect(TOAST_MS.info).toBe(3_000);
  });

  it("errors stay until dismissed", () => {
    expect(TOAST_MS.error).toBe(Infinity);
  });

  it("only the delete toast has Undo", () => {
    expect(toastHasUndo("deleted")).toBe(true);
    expect(toastHasUndo("saved")).toBe(false);
    expect(toastHasUndo("savedOffline")).toBe(false);
    expect(toastHasUndo("info")).toBe(false);
    expect(toastHasUndo("error")).toBe(false);
  });
});

describe("Recently deleted hint", () => {
  it("shows the first 3 times only", () => {
    expect(DELETED_HINT_TIMES).toBe(3);
    expect([0, 1, 2, 3, 4, 50].map(showDeletedHint)).toEqual([true, true, true, false, false, false]);
  });

  it("a broken counter doesn't nag forever", () => {
    expect(showDeletedHint(Number.NaN)).toBe(false);
  });
});

describe("dismissesToasts", () => {
  const outside = { inToast: false };

  it("typing dismisses", () => {
    expect(dismissesToasts({ kind: "type", ...outside })).toBe(true);
  });

  it("tapping a primary button or a tab dismisses", () => {
    expect(dismissesToasts({ kind: "tap", ...outside, primary: true, tab: false })).toBe(true);
    expect(dismissesToasts({ kind: "tap", ...outside, primary: false, tab: true })).toBe(true);
  });

  it("any other tap leaves it (a chip, a date, the background)", () => {
    expect(dismissesToasts({ kind: "tap", ...outside, primary: false, tab: false })).toBe(false);
  });

  it("scrolling dismisses, a shaky tap doesn't", () => {
    expect(dismissesToasts({ kind: "scroll", ...outside, distance: SCROLL_DISMISS_PX })).toBe(true);
    expect(dismissesToasts({ kind: "scroll", ...outside, distance: -40 })).toBe(true);
    expect(dismissesToasts({ kind: "scroll", ...outside, distance: SCROLL_DISMISS_PX - 1 })).toBe(false);
  });

  it("nothing done on the toast itself dismisses it (Undo, ×, swipe)", () => {
    const inToast = { inToast: true };
    expect(dismissesToasts({ kind: "type", ...inToast })).toBe(false);
    expect(dismissesToasts({ kind: "tap", ...inToast, primary: true, tab: false })).toBe(false);
    expect(dismissesToasts({ kind: "scroll", ...inToast, distance: 200 })).toBe(false);
  });
});

describe("takeDeletedHint", () => {
  function counter(start = 0) {
    let n = start;
    return { shown: () => n, markShown: () => void (n += 1), get n() { return n; } };
  }

  it("gives the text 3 times per phone, then never", () => {
    const c = counter();
    const seen = Array.from({ length: 5 }, () => takeDeletedHint(c, "hint"));
    expect(seen).toEqual(["hint", "hint", "hint", undefined, undefined]);
    expect(c.n).toBe(3);
  });

  it("doesn't count when it isn't shown", () => {
    const c = counter(3);
    expect(takeDeletedHint(c, "hint")).toBeUndefined();
    expect(c.n).toBe(3);
  });

  it("no counter (storage blocked or not offered): no hint", () => {
    expect(takeDeletedHint(null, "hint")).toBeUndefined();
    expect(takeDeletedHint({ shown: () => Number.NaN, markShown: () => {} }, "hint")).toBeUndefined();
  });
});
