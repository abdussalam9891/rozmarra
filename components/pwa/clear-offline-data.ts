import { getQueueStore } from "@/lib/offline/idb-store";

/**
 * On logout: delete the pages the service worker kept for offline use (they
 * contain this family's data). Queued offline bills are kept on purpose: they
 * carry their space id and only sync for someone who is still a member of it,
 * so losing a family member's unsynced entries would be the worse outcome.
 */
export async function clearOfflinePages(): Promise<void> {
  if (typeof caches === "undefined") return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith("rz-pages")).map((k) => caches.delete(k)));
}

/** After the account is deleted: the saved pages and the entries still waiting to sync. */
export async function clearAllOfflineData(): Promise<void> {
  const store = getQueueStore();
  const clearQueue = async () => {
    for (const bill of await store.list()) await store.remove(bill.id);
  };
  // Best effort: the account is already gone, so a blocked storage must not stop the logout.
  await Promise.allSettled([clearOfflinePages(), clearQueue()]);
}
