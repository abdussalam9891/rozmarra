import { describe, expect, it } from "vitest";
import {
  isNetworkError,
  MAX_SERVER_ATTEMPTS,
  memoryStore,
  syncQueue,
  toQueued,
  type QueuedBill,
  type SaveOutcome,
  withTimeout,
} from "./queue";

const bill = (id: string, queuedAt: number, attempts = 0): QueuedBill => ({
  id,
  spaceId: "space-1",
  queuedAt,
  attempts,
  input: {
    id,
    spentOn: "2026-12-08",
    totalPaise: 7000,
    categoryId: "22222222-2222-4222-8222-222222222222",
    paymentMode: "upi",
    note: null,
    items: [],
  },
});

const ok: SaveOutcome = { ok: true };

describe("syncQueue", () => {
  it("saves oldest first and empties the queue", async () => {
    const store = memoryStore([bill("b", 2), bill("a", 1)]);
    const order: string[] = [];
    const res = await syncQueue(store, async (b) => {
      order.push(b.id);
      return ok;
    });
    expect(order).toEqual(["a", "b"]);
    expect(res.synced.map((b) => b.id)).toEqual(["a", "b"]);
    expect(res.stopped).toBeNull();
    expect(store.all()).toEqual([]);
  });

  it("stops on a network error and keeps the rest queued", async () => {
    const store = memoryStore([bill("a", 1), bill("b", 2), bill("c", 3)]);
    const res = await syncQueue(store, async (b) => {
      if (b.id === "b") throw new TypeError("Failed to fetch");
      return ok;
    });
    expect(res.stopped).toBe("offline");
    expect(res.synced.map((b) => b.id)).toEqual(["a"]);
    expect(store.all().map((b) => b.id).sort()).toEqual(["b", "c"]);
  });

  it("stops and keeps everything when the login has expired", async () => {
    const store = memoryStore([bill("a", 1), bill("b", 2)]);
    const res = await syncQueue(store, async () => ({ ok: false, code: "auth", error: "Dobara login karo." }));
    expect(res.stopped).toBe("auth");
    expect(store.all()).toHaveLength(2);
    expect(res.rejected).toEqual([]);
  });

  it("drops invalid bills, tells the caller, and carries on", async () => {
    const store = memoryStore([bill("bad", 1), bill("good", 2)]);
    const res = await syncQueue(store, async (b) =>
      b.id === "bad" ? { ok: false, code: "invalid", error: "Category chuno" } : ok,
    );
    expect(res.rejected).toEqual([{ bill: expect.objectContaining({ id: "bad" }), error: "Category chuno" }]);
    expect(res.synced.map((b) => b.id)).toEqual(["good"]);
    expect(store.all()).toEqual([]);
  });

  it("retries server errors, then gives up after the limit", async () => {
    const store = memoryStore([bill("a", 1)]);
    const fail = async (): Promise<SaveOutcome> => ({ ok: false, code: "server", error: "boom" });

    for (let i = 1; i < MAX_SERVER_ATTEMPTS; i++) {
      const res = await syncQueue(store, fail);
      expect(res.rejected).toEqual([]);
      expect(store.all()[0].attempts).toBe(i);
    }
    const last = await syncQueue(store, fail);
    expect(last.rejected).toHaveLength(1);
    expect(store.all()).toEqual([]);
  });

  it("re-queuing the same id overwrites instead of duplicating", async () => {
    const store = memoryStore();
    await store.put(bill("a", 1));
    await store.put({ ...bill("a", 2), input: { ...bill("a", 2).input, totalPaise: 8000 } });
    expect(store.all()).toHaveLength(1);
    expect(store.all()[0].input.totalPaise).toBe(8000);
  });
});

describe("several bills from one save", () => {
  const inputs = ["c", "a", "b"].map((id) => bill(id, 0).input);

  it("syncs them in the order picked, each under its own id", async () => {
    const store = memoryStore();
    await store.putAll(toQueued(inputs, "space-1", 100));
    const order: string[] = [];
    await syncQueue(store, async (b) => {
      order.push(`${b.spaceId}:${b.id}`);
      return ok;
    });
    expect(order).toEqual(["space-1:c", "space-1:a", "space-1:b"]);
    expect(store.all()).toEqual([]);
  });

  it("queuing the same save twice makes no duplicates", async () => {
    const store = memoryStore();
    await store.putAll(toQueued(inputs, "space-1", 100));
    await store.putAll(toQueued(inputs, "space-1", 200));
    expect(store.all()).toHaveLength(3);
  });
});

describe("isNetworkError", () => {
  it("treats offline and fetch TypeErrors as network errors", () => {
    expect(isNetworkError(new Error("x"), false)).toBe(true);
    expect(isNetworkError(new TypeError("Failed to fetch"), true)).toBe(true);
  });
  it("does not treat other errors as network errors when online", () => {
    expect(isNetworkError(new Error("server exploded"), true)).toBe(false);
  });
});

describe("withTimeout", () => {
  it("passes through fast results", async () => {
    await expect(withTimeout(Promise.resolve(1), 50)).resolves.toBe(1);
  });
  it("rejects slow ones with a TypeError (treated as offline)", async () => {
    const slow = new Promise((r) => setTimeout(r, 200));
    await expect(withTimeout(slow, 10)).rejects.toBeInstanceOf(TypeError);
  });
  it("passes through rejections", async () => {
    await expect(withTimeout(Promise.reject(new Error("x")), 50)).rejects.toThrow("x");
  });
});
