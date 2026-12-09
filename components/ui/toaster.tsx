"use client";

import { CircleAlert, CircleCheck, Info, Loader2, TriangleAlert } from "lucide-react";
import { Toaster as Sonner } from "sonner";

/**
 * App-wide toasts. Top-centre so they never cover the bottom tabs or the
 * Add screen's save button. Light theme only (no dark mode in v1).
 *
 * Unstyled + our own classes, so toasts look like the app's white cards and
 * follow the colour theme (--primary) instead of sonner's fixed green/red.
 * No close button: toasts time out and can be swiped away, and the Undo
 * action gets a full 48px tap target.
 */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      theme="light"
      offset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)", left: "0.75rem", right: "0.75rem" }}
      icons={{
        success: <CircleCheck className="size-5 text-primary" aria-hidden />,
        error: <CircleAlert className="size-5 text-destructive" aria-hidden />,
        warning: <TriangleAlert className="size-5 text-orange-600" aria-hidden />,
        info: <Info className="size-5 text-muted-foreground" aria-hidden />,
        loading: <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full min-h-14 items-center gap-3 rounded-xl border bg-background px-4 py-1.5 text-base text-foreground shadow-lg",
          content: "flex min-w-0 flex-1 flex-col gap-0.5 py-2",
          title: "font-medium leading-snug",
          description: "text-sm text-muted-foreground",
          icon: "flex size-5 shrink-0 items-center justify-center",
          error: "border-destructive/30",
          actionButton:
            "-mr-2.5 h-12 shrink-0 rounded-lg px-4 text-base font-semibold text-primary transition-colors hover:bg-primary/10 active:bg-primary/15",
          cancelButton:
            "h-12 shrink-0 rounded-lg px-4 text-base text-muted-foreground active:bg-muted",
        },
      }}
    />
  );
}
