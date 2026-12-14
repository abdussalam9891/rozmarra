import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { cronEnvBuildCheck } from "./lib/server-env";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy. Scripts only from this site (Next's inline bootstrap
 * and the theme and splash scripts need 'unsafe-inline'; dev also needs 'unsafe-eval' for
 * hot reload). Network only to this site and Supabase. Nobody may frame the app.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${isDev ? " ws:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Browsers must always check for a new service worker, or a bad one sticks around.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default function config(phase: string): NextConfig {
  // A production deploy without the daily cron's secrets fails here instead of going live.
  if (phase === PHASE_PRODUCTION_BUILD) {
    const check = cronEnvBuildCheck();
    if (check.level === "fail") throw new Error(`Build stopped: ${check.message}`);
    if (check.level === "warn") console.warn(`⚠ ${check.message}`);
  }
  return nextConfig;
}
