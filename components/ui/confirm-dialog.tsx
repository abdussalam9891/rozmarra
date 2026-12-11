"use client";

import { useRef } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useT } from "@/components/i18n/i18n-provider";

/**
 * "Delete this?" in the middle of the screen, so a stray tap deletes nothing.
 * Focus starts on the safe button, and a tap outside does nothing.
 */
export function ConfirmDialog({
  open,
  title,
  detail,
  confirmLabel,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  /** What exactly is about to go: "doodh · ₹70". */
  detail: string;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const keep = useRef<HTMLButtonElement>(null);
  const button =
    "min-h-12 rounded-full px-3 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-60";
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && !pending && onCancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop
          // Also over the bill sheet's own backdrop.
          forceRender
          className="fixed inset-0 z-50 bg-scrim/40 dark:bg-scrim/50 transition-opacity duration-200 ease-[var(--ease-out)] data-ending-style:opacity-0 data-starting-style:opacity-0"
        />
        <AlertDialog.Popup
          initialFocus={keep}
          className="fixed inset-x-0 top-1/2 z-50 mx-auto w-[calc(100%-2.5rem)] max-w-sm -translate-y-1/2 rounded-[24px] bg-surface p-5 text-ink shadow-float outline-none transition duration-200 ease-[var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
        >
          <AlertDialog.Title className="font-display text-[28px] leading-tight">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-[15px] break-words text-ink-2 tabular-nums">
            {detail}
          </AlertDialog.Description>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button ref={keep} type="button" disabled={pending} onClick={onCancel} className={`${button} bg-sunk text-ink`}>
              {t.common.keep}
            </button>
            <button type="button" disabled={pending} onClick={onConfirm} className={`${button} bg-danger text-danger-foreground`}>
              {confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
