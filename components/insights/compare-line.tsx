"use client";

import { useState } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One line under the month's total: "₹2,100 more than November". Tapping it
 * shows last month's own total underneath.
 */
export function CompareLine({
  text,
  prevText,
  direction,
}: {
  text: string;
  prevText: string;
  direction: "up" | "down" | "same";
}) {
  const [open, setOpen] = useState(false);
  const Icon = direction === "up" ? TrendingUp : direction === "down" ? TrendingDown : Minus;
  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={cn(
          "-ml-1 flex min-h-11 w-fit items-center gap-1.5 rounded-full px-1 text-sm font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring",
          direction === "up" ? "text-up-ink" : direction === "down" ? "text-down-ink" : "text-ink-2",
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {text}
      </button>
      {open && <p className="-mt-1 pb-1 text-sm text-ink-2 tabular-nums">{prevText}</p>}
    </div>
  );
}
