"use client";

import { createContext, useContext } from "react";
import type { AddItem } from "@/lib/add-data";
import type { BudgetLevel } from "@/lib/budget";
import type { ParseResult } from "@/lib/parse/types";
import type { AppPaths } from "@/lib/paths";
import type { HintCounter } from "@/lib/toast";
import type { SaveBillInput } from "@/lib/validation/bills";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Everything the Add and History components write to. Two implementations:
 *   - RealBackend (server actions + offline queue), mounted by app/(app)/layout.tsx
 *   - DemoStore (memory only), mounted by app/demo/layout.tsx
 * Components never import server actions themselves, so the demo's code can't
 * reach the database at all.
 */
export type Backend = {
  /** Links between screens: the app's own, or the demo's. */
  paths: AppPaths;
  saveBill(input: SaveBillInput, spaceId: string): Promise<Result<{ id: string }>>;
  deleteBill(id: string): Promise<Result>;
  restoreBill(id: string): Promise<Result>;
  createItem(input: { name: string; categoryId: string | null }): Promise<Result<AddItem>>;
  /** "Likh ke daalo": asks the server (AI) to read what the rules couldn't. Null: rules only. */
  parseExpenses: ((text: string) => Promise<ParseResult>) | null;
  /** Where a new bill goes when there is no network. Null: saving needs no network. */
  offline: {
    /**
     * All bills of one save (several for a split), for the signed-in person.
     * `maybeSaved`: sent but timed out, so it may already be on the server.
     */
    queue(inputs: SaveBillInput[], spaceId: string, maybeSaved?: boolean): Promise<void>;
    undo(id: string): Promise<boolean>;
    /** Waiting on this phone for that day, so not in the server's total yet. */
    pendingPaise(spaceId: string, day: string): Promise<number>;
    /** Runs `onChange` when the waiting bills change; returns the unsubscribe. */
    watch(onChange: () => void): () => void;
  } | null;
  /** Remembers on this phone that the one-time family card was shown. Null: never show it. */
  familyCard: { shown(spaceId: string): boolean; markShown(spaceId: string): void } | null;
  /** Remembers which budget banners were closed, per home and month (this phone, or this visit in the demo). */
  budgetBanner: {
    closed(spaceId: string, month: string): BudgetLevel[];
    close(spaceId: string, month: string, level: BudgetLevel): void;
  };
  /** Counts the "Find it in Recently deleted" hints this phone has shown (lib/toast.ts). */
  deletedHint: HintCounter | null;
  logError(where: string, message: string): void;
};

const BackendContext = createContext<Backend | null>(null);

export function BackendProvider({ value, children }: { value: Backend; children: React.ReactNode }) {
  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>;
}

/**
 * No default on purpose: falling back to the real actions would let a demo
 * screen write into a signed-in visitor's own home.
 */
export function useBackend(): Backend {
  const backend = useContext(BackendContext);
  if (!backend) throw new Error("useBackend: no BackendProvider above this component");
  return backend;
}
