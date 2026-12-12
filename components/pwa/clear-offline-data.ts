import { clearQueueOf } from "@/lib/offline/client";

/**
 * On logout: delete the pages the service worker kept for offline use (they
 * contain this family's data). Queued offline bills are kept on purpose: each
 * remembers who logged it and only syncs when that person logs in here again,
 * so losing a family member's unsynced entries would be the worse outcome.
 */
export async function clearOfflinePages(): Promise<void> {
  if (typeof caches === "undefined") return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith("rz-pages")).map((k) => caches.delete(k)));
}

/** localStorage keys tied to the person or their home (theme, language and splash stay: they're the phone's). */
const PER_USER_KEYS = ["rz-rec-", "rz-family-card-"];

export function clearPerUserStorage(): void {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && PER_USER_KEYS.some((p) => key.startsWith(p))) doomed.push(key);
    }
    for (const key of doomed) localStorage.removeItem(key);
  } catch {
    // Storage blocked: nothing was stored either.
  }
}

/** Gives up after `ms`, so a stuck service worker can never block a logout. */
function within<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

/**
 * Turns off this phone's reminders for whoever is leaving. Returns the endpoint
 * so the server can delete its row (while still logged in), or null.
 */
async function unsubscribePush(): Promise<string | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const reg = await within(navigator.serviceWorker.getRegistration(), 2000, undefined);
    const sub = await within(reg?.pushManager.getSubscription() ?? Promise.resolve(null), 2000, null);
    if (!sub) return null;
    const endpoint = sub.endpoint;
    await within(sub.unsubscribe(), 2000, false);
    return endpoint;
  } catch {
    return null;
  }
}

/**
 * Everything on this phone that belongs to the person logging out, except
 * their queued bills (see above). Returns the push endpoint for the server to delete.
 */
export async function clearForLogout(): Promise<string | null> {
  clearPerUserStorage();
  const [endpoint] = await Promise.all([unsubscribePush(), clearOfflinePages().catch(() => undefined)]);
  return endpoint;
}

/** After the account is deleted: the saved pages, their entries still waiting to sync, and the rest. */
export async function clearAllOfflineData(userId: string): Promise<void> {
  // Best effort: the account is already gone, so a blocked storage must not stop the logout.
  // Other people's queued entries on this phone are theirs: they stay.
  await Promise.allSettled([clearForLogout(), clearQueueOf(userId)]);
}
