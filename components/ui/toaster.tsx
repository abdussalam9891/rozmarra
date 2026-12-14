"use client";

import { CircleAlert, CircleCheck, Info, Loader2, TriangleAlert, X } from "lucide-react";
import { Toaster as Sonner } from "sonner";
import { useT } from "@/components/i18n/i18n-provider";
import { ToastDismisser } from "@/components/ui/toast-dismisser";

/**
 * App-wide toasts: a dark pill in both themes, floating at the bottom above
 * the tab bar, with Undo in gold. --toast-bottom (app/globals.css) lifts it
 * above whatever is fixed at the bottom of the current screen: the tab bar,
 * and on Add/Edit also the Save button, so a toast never covers Save and a
 * quick second entry stays one tap away.
 *
 * One at a time (lib/notify.ts replaces the old one), timings in lib/toast.ts.
 * Gone with a swipe, the × (for keyboards and screen readers), or as soon as
 * the user carries on (ToastDismisser). Unstyled + our own classes; Undo and
 * × each get a full 48px tap target.
 */
export function Toaster() {
  const t = useT();
  return (
    <>
      <Sonner
        position="bottom-center"
        theme="light"
        visibleToasts={1}
        closeButton
        offset={{ bottom: "var(--toast-bottom)" }}
        mobileOffset={{ bottom: "var(--toast-bottom)", left: "0.75rem", right: "0.75rem" }}
        icons={{
          success: <CircleCheck className="size-5 text-gold" aria-hidden />,
          error: <CircleAlert className="size-5 text-toast-danger" aria-hidden />,
          warning: <TriangleAlert className="size-5 text-gold" aria-hidden />,
          info: <Info className="size-5 text-toast-ink/70" aria-hidden />,
          loading: <Loader2 className="size-5 animate-spin text-toast-ink/70" aria-hidden />,
          close: <X className="size-5" aria-hidden />,
        }}
        toastOptions={{
          unstyled: true,
          closeButtonAriaLabel: t.toast.close,
          classNames: {
            toast:
              "flex w-full min-h-[52px] items-center gap-3 rounded-[26px] bg-toast py-1 pr-1.5 pl-4 text-base text-toast-ink shadow-float",
            content: "flex min-w-0 flex-1 flex-col gap-0.5 py-2.5",
            title: "font-medium leading-snug",
            description: "text-sm text-toast-ink/70",
            icon: "flex size-5 shrink-0 items-center justify-center",
            actionButton:
              "h-12 shrink-0 rounded-full px-4 text-base font-semibold text-gold outline-none transition-colors hover:bg-toast-ink/10 focus-visible:ring-2 focus-visible:ring-gold active:bg-toast-ink/15",
            cancelButton:
              "h-12 shrink-0 rounded-full px-4 text-base text-toast-ink/70 active:bg-toast-ink/10",
            // Sonner puts it first; order-last moves it to the end of the pill.
            closeButton:
              "order-last flex size-12 shrink-0 items-center justify-center rounded-full text-toast-ink/70 outline-none hover:bg-toast-ink/10 focus-visible:ring-2 focus-visible:ring-gold active:bg-toast-ink/15",
          },
        }}
      />
      <ToastDismisser />
    </>
  );
}
