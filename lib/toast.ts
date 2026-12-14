/**
 * Toast rules, kept apart from the UI so they can be tested. Every toast goes
 * through lib/notify.ts, which applies these; only one is on screen at a time.
 */

/** What a toast says, which decides how long it stays and whether it may offer Undo. */
export type ToastKind = "saved" | "savedOffline" | "deleted" | "info" | "error";

/**
 * How long each kind stays up.
 * - saved: a glance, no Undo (the Save button already celebrates).
 * - savedOffline: longer, it has more to say (it syncs when the net is back). No Undo either.
 * - deleted: long enough to reach Undo.
 * - error: until the user closes it, swipes it, or carries on (see dismissesToasts).
 */
export const TOAST_MS: Record<ToastKind, number> = {
  saved: 2_000,
  savedOffline: 4_000,
  deleted: 4_000,
  info: 3_000,
  error: Infinity,
};

/** Only a delete can be taken back from its toast. */
export function toastHasUndo(kind: ToastKind): boolean {
  return kind === "deleted";
}

/** "Find it in Recently deleted" goes under the first few deletes on this phone, then it's known. */
export const DELETED_HINT_TIMES = 3;

export function showDeletedHint(timesShown: number): boolean {
  return Number.isFinite(timesShown) && timesShown < DELETED_HINT_TIMES;
}

/** Where this phone counts the hints it has shown (null: never show it). */
export type HintCounter = { shown(): number; markShown(): void };

/** The hint text if it's still due on this phone, counting this showing; otherwise undefined. */
export function takeDeletedHint(counter: HintCounter | null, text: string): string | undefined {
  if (!counter || !showDeletedHint(counter.shown())) return undefined;
  counter.markShown();
  return text;
}

/** A touch or wheel that moves the page at least this far counts as scrolling; less is a shaky tap. */
export const SCROLL_DISMISS_PX = 10;

/** The bits of a user's action that decide whether the toast should get out of the way. */
export type UserAction =
  | { kind: "type"; inToast: boolean }
  | { kind: "tap"; inToast: boolean; primary: boolean; tab: boolean }
  | { kind: "scroll"; inToast: boolean; distance: number };

/**
 * The user has moved on: typing, tapping a primary button, scrolling the list
 * or changing tab clears the toast at once. Whatever happens on the toast
 * itself (Undo, ×, a swipe) is the toast's own business.
 */
export function dismissesToasts(action: UserAction): boolean {
  if (action.inToast) return false;
  switch (action.kind) {
    case "type":
      return true;
    case "tap":
      return action.primary || action.tab;
    case "scroll":
      return Math.abs(action.distance) >= SCROLL_DISMISS_PX;
  }
}
