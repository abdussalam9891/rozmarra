import { toast, type ExternalToast } from "sonner";
import { TOAST_MS } from "@/lib/toast";

/**
 * THE way to show a toast (client only). Each kind gets its timing from
 * lib/toast.ts, and a new toast replaces whatever is on screen: one at a time.
 * Don't import "sonner" anywhere else.
 */

type Extra = Pick<ExternalToast, "id" | "description" | "onAutoClose" | "onDismiss">;

export const notify = {
  /** After a save: short, never with Undo. */
  saved(text: string, extra?: Extra) {
    toast.dismiss();
    return toast.success(text, { ...extra, duration: TOAST_MS.saved });
  },

  /** After a save that waits for the net: longer, still no Undo. */
  savedOffline(text: string, extra?: Extra) {
    toast.dismiss();
    return toast.success(text, { ...extra, duration: TOAST_MS.savedOffline });
  },

  /** After a delete, with Undo. For "where to find it later", pass takeDeletedHint(…) as the description. */
  deleted(text: string, undo: { label: string; onUndo: () => void }, extra?: Extra) {
    toast.dismiss();
    return toast(text, {
      ...extra,
      action: { label: undo.label, onClick: undo.onUndo },
      duration: TOAST_MS.deleted,
    });
  },

  /** Anything else worth a word: "Restored", "Reminders on"… */
  info(text: string, extra?: Extra) {
    toast.dismiss();
    return toast(text, { ...extra, duration: TOAST_MS.info });
  },

  /** Like info, with the check mark. */
  success(text: string, extra?: Extra) {
    toast.dismiss();
    return toast.success(text, { ...extra, duration: TOAST_MS.info });
  },

  /** Stays until closed, swiped, or the user carries on. */
  error(text: string, extra?: Extra) {
    toast.dismiss();
    return toast.error(text, { ...extra, duration: TOAST_MS.error });
  },

  /** Takes these toasts away, or all of them. */
  dismiss(id?: string | number) {
    toast.dismiss(id);
  },
};
