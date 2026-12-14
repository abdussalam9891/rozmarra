"use client";

import { useState, useTransition } from "react";
import { notify } from "@/lib/notify";
import { useT } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

type Props = {
  /** What the first tap shows: a row, a small text button, etc. */
  trigger: (open: () => void) => React.ReactNode;
  /** Plain sentence saying exactly what will happen. */
  warning: string;
  /** Runs on "Yes". Return an error message to show, or nothing on success. */
  onConfirm: () => Promise<string | void>;
  danger?: boolean;
  /** Start in the warning state (when the first tap happened elsewhere). */
  defaultOpen?: boolean;
  onCancel?: () => void;
};

/**
 * Two-step confirm without a pop-up: the first tap turns the row into a
 * warning with "Yes" / "Cancel". Used only for things Undo can't reverse
 * (removing someone, a new invite code, leaving, deleting the account).
 */
export function ConfirmAction({ trigger, warning, onConfirm, danger = true, defaultOpen = false, onCancel }: Props) {
  const t = useT();
  const [asking, setAsking] = useState(defaultOpen);
  const [pending, start] = useTransition();

  if (!asking) return <>{trigger(() => setAsking(true))}</>;

  return (
    <div role="alertdialog" aria-live="polite" className="flex flex-col gap-3 px-4 py-3.5">
      <p className="text-base leading-[1.45] text-ink">{warning}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setAsking(false);
            onCancel?.();
          }}
          className="h-12 rounded-full bg-sunk text-base font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {t.settings.confirmNo}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                const err = await onConfirm();
                if (err) {
                  notify.error(err);
                  return;
                }
                setAsking(false);
              } catch (e) {
                // redirect() from a server action throws on purpose; let it through.
                if (e && typeof e === "object" && "digest" in e) throw e;
                notify.error(t.err.generic);
              }
            })
          }
          className={cn(
            "h-12 rounded-full text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
            danger ? "bg-danger text-danger-foreground" : "bg-ink text-paper",
          )}
        >
          {t.settings.confirmYes}
        </button>
      </div>
    </div>
  );
}
