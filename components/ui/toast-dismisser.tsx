"use client";

import { useEffect } from "react";
import { dismissesToasts, type UserAction } from "@/lib/toast";
import { notify } from "@/lib/notify";

/** Marks what counts as a primary button or a tab for dismissing toasts (see lib/toast.ts). */
export const PRIMARY_ATTR = "data-primary";
export const TAB_ATTR = "data-tab";

function inToast(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest("[data-sonner-toaster]") !== null;
}

/**
 * Clears the toast the moment the user moves on: types, taps a primary button
 * or a tab, or scrolls. Listens on the whole page; renders nothing.
 */
export function ToastDismisser() {
  useEffect(() => {
    let touchY: number | null = null;

    function apply(action: UserAction) {
      if (dismissesToasts(action)) notify.dismiss();
    }

    // InputEvent only: real typing, not a checkbox flipping.
    const onInput = (e: Event) => {
      if (e instanceof InputEvent) apply({ kind: "type", inToast: inToast(e.target) });
    };
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      apply({
        kind: "tap",
        inToast: inToast(el),
        primary: el?.closest(`[${PRIMARY_ATTR}]`) != null,
        tab: el?.closest(`[${TAB_ATTR}]`) != null,
      });
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = inToast(e.target) ? null : (e.touches[0]?.clientY ?? null);
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (touchY === null || y === undefined) return;
      apply({ kind: "scroll", inToast: false, distance: y - touchY });
    };
    const onWheel = (e: WheelEvent) => apply({ kind: "scroll", inToast: inToast(e.target), distance: e.deltaY });

    const opts = { capture: true, passive: true } as const;
    document.addEventListener("input", onInput, opts);
    document.addEventListener("click", onClick, opts);
    document.addEventListener("touchstart", onTouchStart, opts);
    document.addEventListener("touchmove", onTouchMove, opts);
    document.addEventListener("wheel", onWheel, opts);
    return () => {
      document.removeEventListener("input", onInput, opts);
      document.removeEventListener("click", onClick, opts);
      document.removeEventListener("touchstart", onTouchStart, opts);
      document.removeEventListener("touchmove", onTouchMove, opts);
      document.removeEventListener("wheel", onWheel, opts);
    };
  }, []);

  return null;
}
