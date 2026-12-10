"use client";

import Link from "next/link";
import { OPENED_PRIVACY_KEY } from "@/lib/privacy";

/** Link to /privacy that lets its ← go back to this screen. */
export function PrivacyLink({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <Link
      href="/privacy"
      className={className}
      onClick={() => {
        try {
          sessionStorage.setItem(OPENED_PRIVACY_KEY, "1");
        } catch {
          // storage blocked: ← will use its fallback
        }
      }}
    >
      {children}
    </Link>
  );
}
