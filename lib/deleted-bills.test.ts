import { describe, expect, it, vi } from "vitest";
import { KEEP_DELETED_DAYS, daysLeft, purgeInBatches } from "./deleted-bills";

describe("daysLeft", () => {
  const now = new Date("2026-12-14T12:00:00Z");

  it("is 30 right after deleting", () => {
    expect(daysLeft("2026-12-14T12:00:00Z", now)).toBe(KEEP_DELETED_DAYS);
    expect(daysLeft("2026-12-14T11:59:00Z", now)).toBe(30);
  });

  it("counts down whole days, rounding up", () => {
    expect(daysLeft("2026-12-13T12:00:00Z", now)).toBe(29);
    expect(daysLeft("2026-12-13T11:00:00Z", now)).toBe(29);
    expect(daysLeft("2026-11-16T12:00:00Z", now)).toBe(2);
  });

  it("never says 0 or less while the bill is still listed", () => {
    expect(daysLeft("2026-11-14T13:00:00Z", now)).toBe(1);
    expect(daysLeft("2026-11-01T00:00:00Z", now)).toBe(1);
  });

  it("caps a clock-skewed future deletion at 30", () => {
    expect(daysLeft("2026-12-20T00:00:00Z", now)).toBe(30);
  });

  it("falls back to 30 for a bad timestamp", () => {
    expect(daysLeft("not a date", now)).toBe(30);
  });
});

describe("purgeInBatches", () => {
  it("stops after a short batch", async () => {
    const batch = vi.fn().mockResolvedValueOnce(500).mockResolvedValueOnce(500).mockResolvedValueOnce(12);
    expect(await purgeInBatches(batch)).toEqual({ removed: 1012, batches: 3, done: true });
    expect(batch).toHaveBeenCalledTimes(3);
    expect(batch).toHaveBeenCalledWith(500);
  });

  it("makes one call when there is nothing to purge", async () => {
    const batch = vi.fn().mockResolvedValue(0);
    expect(await purgeInBatches(batch)).toEqual({ removed: 0, batches: 1, done: true });
  });

  it("checks once more after an exactly full batch", async () => {
    const batch = vi.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(0);
    expect(await purgeInBatches(batch, { size: 2 })).toEqual({ removed: 2, batches: 2, done: true });
  });

  it("stops at the per-run cap and says it isn't done", async () => {
    const batch = vi.fn().mockResolvedValue(2);
    expect(await purgeInBatches(batch, { size: 2, maxBatches: 3 })).toEqual({ removed: 6, batches: 3, done: false });
    expect(batch).toHaveBeenCalledTimes(3);
  });

  it("lets a failing batch throw", async () => {
    const batch = vi.fn().mockResolvedValueOnce(2).mockRejectedValueOnce(new Error("db down"));
    await expect(purgeInBatches(batch, { size: 2 })).rejects.toThrow("db down");
  });
});
