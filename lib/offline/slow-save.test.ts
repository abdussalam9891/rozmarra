/**
 * F-03: a save that reaches the server but answers after the 12 s timeout.
 * F-01: queued bills only sync for the person who logged them.
 *
 * `server` mimics save_bill: a normal save upserts (deleted_at untouched), an
 * insert-only replay leaves an existing row alone, delete is a soft delete.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveBillInput } from "@/lib/validation/bills";
import {
  memoryStore,
  queueStatus,
  SAVE_TIMEOUT_MS,
  syncQueue,
  toQueued,
  undoQueued,
  withTimeout,
  type QueuedBill,
  type QueueOwner,
  type SaveOutcome,
} from "./queue";

type Row = { total: number | null; updatedAt: number; deleted: boolean; addedBy: string };

function fakeServer() {
  const rows = new Map<string, Row>();
  let clock = 0;
  return {
    rows,
    /** Normal save from the Add form (upsert). */
    save(input: SaveBillInput, userId: string) {
      const row = rows.get(input.id);
      clock += 1;
      if (row) Object.assign(row, { total: input.totalPaise, updatedAt: clock });
      else rows.set(input.id, { total: input.totalPaise, updatedAt: clock, deleted: false, addedBy: userId });
    },
    /** Offline-queue replay: never overwrites what's there. */
    insertOnly(input: SaveBillInput, userId: string) {
      if (!rows.has(input.id)) this.save(input, userId);
    },
    softDelete(id: string): boolean {
      const row = rows.get(id);
      if (!row || row.deleted) return false;
      row.deleted = true;
      return true;
    },
    /** An edit made in History on another phone. */
    edit(id: string, total: number) {
      clock += 1;
      Object.assign(rows.get(id)!, { total, updatedAt: clock });
    },
  };
}

const asha: QueueOwner = { id: "user-asha", name: "Asha" };
const rajesh: QueueOwner = { id: "user-rajesh", name: "Rajesh" };

const input = (id: string, totalPaise = 27100): SaveBillInput => ({
  id,
  spentOn: "2026-12-13",
  totalPaise,
  categoryId: "22222222-2222-4222-8222-222222222222",
  paymentMode: "upi",
  note: null,
  items: [],
});

let server: ReturnType<typeof fakeServer>;

/** The client side, wired to the fake server like lib/offline/client.ts is to the server actions. */
function client(userId: string) {
  const replay = async (b: QueuedBill): Promise<SaveOutcome> => {
    server.insertOnly(b.input, userId);
    return { ok: true };
  };
  const discard = async (b: QueuedBill): Promise<SaveOutcome> => {
    server.insertOnly(b.input, userId);
    server.softDelete(b.id);
    return { ok: true };
  };
  return {
    replay,
    discard,
    remote: { discard, remove: async (id: string) => server.softDelete(id) },
  };
}

/** A save request that the server processes after `landsAfter` ms and answers right then. */
function slowSave(bill: SaveBillInput, userId: string, landsAfter: number) {
  return new Promise<{ ok: true }>((resolve) =>
    setTimeout(() => {
      server.save(bill, userId);
      resolve({ ok: true });
    }, landsAfter),
  );
}

/** What use-save-bills does: save with a 12 s timeout, queue on timeout as maybeSaved. */
async function saveFromAddScreen(store: ReturnType<typeof memoryStore>, bill: SaveBillInput, landsAfter: number) {
  try {
    await withTimeout(slowSave(bill, asha.id, landsAfter), SAVE_TIMEOUT_MS);
    return "saved" as const;
  } catch (err) {
    expect(err).toBeInstanceOf(TypeError); // treated as "no network"
    await store.putAll(toQueued([bill], "space-1", Date.now(), { owner: asha, maybeSaved: true }));
    return "queued" as const;
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  server = fakeServer();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a save that lands after 12 s", () => {
  it("is queued as maybe-saved", async () => {
    const store = memoryStore();
    const done = saveFromAddScreen(store, input("slow"), 15_000);
    await vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS);
    expect(await done).toBe("queued");
    expect(store.all()[0]).toMatchObject({ id: "slow", maybeSaved: true, owner: asha });
  });

  it("Undo after it landed deletes it on the server too", async () => {
    const store = memoryStore();
    const done = saveFromAddScreen(store, input("slow"), 15_000);
    await vi.advanceTimersByTimeAsync(15_000);
    await done;
    expect(server.rows.get("slow")?.deleted).toBe(false); // landed

    expect(await undoQueued(store, "slow", client(asha.id).remote)).toBe(true);
    expect(server.rows.get("slow")?.deleted).toBe(true);
    expect(store.all()).toEqual([]);
  });

  it("Undo before it lands still wins when it lands later", async () => {
    const store = memoryStore();
    const done = saveFromAddScreen(store, input("slow"), 40_000);
    await vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS);
    await done;

    await undoQueued(store, "slow", client(asha.id).remote);
    expect(server.rows.get("slow")?.deleted).toBe(true);

    await vi.advanceTimersByTimeAsync(40_000); // the first request finally lands (upsert)
    expect(server.rows.get("slow")).toMatchObject({ deleted: true });
  });

  it("Undo with no network finishes on the next sync", async () => {
    const store = memoryStore();
    const done = saveFromAddScreen(store, input("slow"), 15_000);
    await vi.advanceTimersByTimeAsync(15_000);
    await done;

    const offline = async (): Promise<SaveOutcome> => {
      throw new TypeError("Failed to fetch");
    };
    expect(await undoQueued(store, "slow", { discard: offline, remove: offline as never })).toBe(true);
    expect(store.all()[0]).toMatchObject({ id: "slow", undone: true });
    expect(queueStatus(store.all(), asha.id)).toMatchObject({ mine: 0, undone: 1 });

    const c = client(asha.id);
    const res = await syncQueue(store, c.replay, { userId: asha.id, discard: c.discard });
    expect(res.synced).toEqual([]); // no "1 entry synced" toast for an undo
    expect(server.rows.get("slow")?.deleted).toBe(true);
    expect(store.all()).toEqual([]);
  });

  it("a later sync never overwrites a newer edit made elsewhere", async () => {
    const store = memoryStore();
    const done = saveFromAddScreen(store, input("slow", 27100), 15_000);
    await vi.advanceTimersByTimeAsync(15_000);
    await done;
    const landedAt = server.rows.get("slow")!.updatedAt;

    server.edit("slow", 99900); // ₹271 → ₹999 in History on another phone
    const c = client(asha.id);
    const res = await syncQueue(store, c.replay, { userId: asha.id, discard: c.discard });

    expect(res.synced.map((b) => b.id)).toEqual(["slow"]);
    expect(server.rows.get("slow")).toMatchObject({ total: 99900 });
    expect(server.rows.get("slow")!.updatedAt).toBeGreaterThan(landedAt);
    expect(store.all()).toEqual([]);
  });

  it("a save that never landed is saved by the sync", async () => {
    const store = memoryStore();
    const lost = new Promise<{ ok: true }>(() => {}); // request died on the way
    const done = withTimeout(lost, SAVE_TIMEOUT_MS).catch(() =>
      store.putAll(toQueued([input("lost", 5000)], "space-1", 0, { owner: asha, maybeSaved: true })),
    );
    await vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS);
    await done;

    const c = client(asha.id);
    await syncQueue(store, c.replay, { userId: asha.id, discard: c.discard });
    expect(server.rows.get("lost")).toMatchObject({ total: 5000, deleted: false });
  });

  it("Undo tapped while the sync's save is on its way is not lost", async () => {
    const store = memoryStore(toQueued([input("race")], "space-1", 0, { owner: asha, maybeSaved: true }));
    const c = client(asha.id);
    const replay = async (b: QueuedBill): Promise<SaveOutcome> => {
      await undoQueued(store, b.id, { discard: async () => { throw new TypeError("offline"); }, remove: async () => false });
      return c.replay(b);
    };
    await syncQueue(store, replay, { userId: asha.id, discard: c.discard });
    expect(store.all()[0]).toMatchObject({ id: "race", undone: true });

    await syncQueue(store, c.replay, { userId: asha.id, discard: c.discard });
    expect(server.rows.get("race")?.deleted).toBe(true);
    expect(store.all()).toEqual([]);
  });

  it("an entry that was never sent is just dropped on Undo (no server call)", async () => {
    const store = memoryStore(toQueued([input("offline")], "space-1", 0, { owner: asha }));
    const remote = { discard: vi.fn(), remove: vi.fn() };
    expect(await undoQueued(store, "offline", remote)).toBe(true);
    expect(remote.discard).not.toHaveBeenCalled();
    expect(store.all()).toEqual([]);
  });
});

describe("shared phone", () => {
  const queued = () =>
    memoryStore([
      ...toQueued([input("a1"), input("a2")], "space-1", 0, { owner: asha }),
      ...toQueued([input("r1")], "space-1", 10, { owner: rajesh }),
    ]);

  it("syncs only the signed-in person's entries, saved under their name", async () => {
    const store = queued();
    const c = client(rajesh.id);
    const res = await syncQueue(store, c.replay, { userId: rajesh.id, discard: c.discard });
    expect(res.synced.map((b) => b.id)).toEqual(["r1"]);
    expect(server.rows.get("r1")?.addedBy).toBe(rajesh.id);
    expect(server.rows.has("a1")).toBe(false);
    expect(store.all().map((b) => b.id).sort()).toEqual(["a1", "a2"]);
  });

  it("keeps the others for their owner and says whose they are", () => {
    expect(queueStatus(queued().all(), rajesh.id)).toEqual({
      mine: 1,
      undone: 0,
      others: [{ name: "Asha", count: 2 }],
    });
  });

  it("syncs them when their owner logs in", async () => {
    const store = queued();
    const c = client(asha.id);
    await syncQueue(store, c.replay, { userId: asha.id, discard: c.discard });
    expect(server.rows.get("a1")?.addedBy).toBe(asha.id);
    expect(store.all().map((b) => b.id)).toEqual(["r1"]);
  });

  it("entries queued before owners were recorded sync for whoever logs in", async () => {
    const legacy = toQueued([input("old")], "space-1", 0)[0];
    expect(legacy.owner).toBeUndefined();
    const store = memoryStore([legacy]);
    const c = client(rajesh.id);
    const res = await syncQueue(store, c.replay, { userId: rajesh.id, discard: c.discard });
    expect(res.synced.map((b) => b.id)).toEqual(["old"]);
  });
});
