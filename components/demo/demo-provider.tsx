"use client";

import { createContext, useContext, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BackendProvider, type Backend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import type { BudgetLevel } from "@/lib/budget";
import { generateDemoDb } from "@/lib/demo/generate";
import { createDemoStore, type DemoStore } from "@/lib/demo/store";
import type { DemoDb } from "@/lib/demo/types";
import { errText } from "@/lib/i18n";
import { DEMO_PATHS } from "@/lib/paths";

const StoreContext = createContext<DemoStore | null>(null);

/**
 * Runs the real screens on sample data held in this component's state. Mounted
 * by app/demo/layout.tsx, so it lives while moving between the demo's tabs and
 * is gone on refresh.
 */
export function DemoProvider({ now, children }: { now: string; children: React.ReactNode }) {
  const t = useT();
  // `now` comes from the server, so the first browser render matches the server's HTML.
  const [store] = useState(() => createDemoStore(generateDemoDb(new Date(now))));

  // The demo stores nothing on the phone: the "Recently deleted" hint counts for this visit only.
  const hintsShown = useRef(0);
  // …and closed budget banners stay closed for this visit only.
  const bannersClosed = useRef(new Map<string, BudgetLevel[]>());

  const backend = useMemo<Backend>(() => {
    type Outcome<T> = { ok: true; data: T } | { ok: false; code: string };
    const reply = async <T,>(res: Outcome<T>) =>
      res.ok ? res : { ok: false as const, error: errText(t, res.code) };
    return {
      paths: DEMO_PATHS,
      saveBill: (input) => reply(store.saveBill(input)),
      deleteBill: (id) => reply(store.deleteBill(id)),
      restoreBill: (id) => reply(store.restoreBill(id)),
      createItem: (input) => reply(store.createItem(input)),
      parseExpenses: null,
      offline: null,
      familyCard: null,
      budgetBanner: {
        closed: (spaceId, month) => bannersClosed.current.get(`${spaceId}:${month}`) ?? [],
        close: (spaceId, month, level) => {
          const key = `${spaceId}:${month}`;
          bannersClosed.current.set(key, [...(bannersClosed.current.get(key) ?? []), level]);
        },
      },
      deletedHint: {
        shown: () => hintsShown.current,
        markShown: () => {
          hintsShown.current += 1;
        },
      },
      logError: (where, message) => console.error(where, message),
    };
  }, [store, t]);

  return (
    <StoreContext.Provider value={store}>
      <BackendProvider value={backend}>{children}</BackendProvider>
    </StoreContext.Provider>
  );
}

/** The demo's store, for screens that write outside the Backend (Settings → Budget). */
export function useDemoStore(): DemoStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useDemoStore: no DemoProvider above this component");
  return store;
}

/** The demo's current data; re-renders on every change. */
export function useDemoDb(): DemoDb {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useDemoDb: no DemoProvider above this component");
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
