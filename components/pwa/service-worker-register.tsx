"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js in production builds only: in `next dev` a caching service
 * worker would serve stale chunks and fight hot reload. Test offline with
 * `npm run build && npm start`.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => {
      console.warn("Service worker registration failed", err);
    });
  }, []);
  return null;
}
