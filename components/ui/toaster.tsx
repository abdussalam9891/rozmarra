"use client";

import { Toaster as Sonner } from "sonner";

/**
 * App-wide toasts. Top-centre so they never cover the bottom tabs or the
 * Add screen's save button. Light theme only (no dark mode in v1).
 */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      theme="light"
      richColors
      closeButton
      offset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}
      toastOptions={{ className: "text-base" }}
    />
  );
}
