"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The rest of a list, behind a row at its end: "See all categories (9)". Sits
 * inside the <ul>, so the rows open in place, in the same group.
 */
export function ShowMoreRows({
  showLabel,
  lessLabel,
  children,
}: {
  showLabel: string;
  lessLabel: string;
  /** The hidden <li> rows. */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && children}
      <li className="border-t border-line">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-h-12 w-full items-center justify-center gap-1.5 px-4 text-sm font-semibold text-brand-ink outline-none focus-visible:bg-brand-soft active:bg-sunk/60"
        >
          {open ? lessLabel : showLabel}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      </li>
    </>
  );
}
