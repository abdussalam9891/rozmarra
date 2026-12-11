"use client";

import { CornerRightUp } from "lucide-react";

/**
 * The Save button, fixed above the tab bar. The screen leaves exactly its height
 * free at the end (--savebar-h in globals.css), so the last thing on the page can
 * always be scrolled clear of it.
 */
export function SaveBar({
  reason,
  onReason,
  children,
}: {
  /** Why it can't be saved yet. Tapping it goes there. */
  reason?: string | null;
  onReason?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      data-reason={reason ? "" : undefined}
      className="rz-save-bar fixed inset-x-0 bottom-[var(--tabbar-clear)] z-20 mx-auto w-full max-w-md bg-background px-5 pb-3"
    >
      {reason && (
        <button
          type="button"
          onClick={onReason}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="truncate border-b-2 border-gold">{reason}</span>
          <CornerRightUp className="size-4 shrink-0" aria-hidden />
        </button>
      )}
      {children}
    </div>
  );
}
