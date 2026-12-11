"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { CategoryIcon, categoryTone } from "@/components/category-icon";
import { cn } from "@/lib/utils";

export type SplitRow = {
  id: string;
  emoji: string;
  name: string;
  /** Already formatted, e.g. "₹15,000". */
  value: string;
  /** e.g. "72% · ↑5%". */
  note: string;
  /** Bar length: share of the fixed total, 0–100. */
  sharePct: number;
};

type Stat = { label: string; value: string; hint: string };

/**
 * Fixed / Variable figures under the hero total. Tapping Fixed opens what it
 * is made of (rent, bills, fees) right there; tapping Variable jumps to the
 * category list further down, which already breaks it up.
 */
export function FixedVariableSplit({
  fixed,
  variable,
  fixedRows,
  variableHref,
  breakdownLabel,
}: {
  fixed: Stat;
  variable: Stat;
  fixedRows: SplitRow[];
  /** "#category-list" when that list is on the page, else null. */
  variableHref: string | null;
  /** Accessible name of the fixed breakdown list. */
  breakdownLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const canOpen = fixedRows.length > 0;

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {canOpen ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="fixed-breakdown"
            onClick={() => setOpen((v) => !v)}
            className={cn(statClass, open && "bg-sunk")}
          >
            <StatBody dotClass="bg-ink" stat={fixed} chevron={open ? "up" : "down"} />
          </button>
        ) : (
          <div className={cn(statClass, "pointer-events-none")}>
            <StatBody dotClass="bg-ink" stat={fixed} />
          </div>
        )}
        {variableHref ? (
          <a href={variableHref} className={statClass}>
            <StatBody dotClass="bg-brand-ink" stat={variable} chevron="down" />
          </a>
        ) : (
          <div className={cn(statClass, "pointer-events-none")}>
            <StatBody dotClass="bg-brand-ink" stat={variable} />
          </div>
        )}
      </div>

      {open && (
        <ul
          id="fixed-breakdown"
          aria-label={breakdownLabel}
          className="rz-enter mt-3 flex flex-col gap-3.5 rounded-[14px] bg-sunk/70 p-3"
        >
          {fixedRows.map((r, i) => (
            <li key={r.id} className="flex items-center gap-3">
              <CategoryIcon emoji={r.emoji} size={36} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-[13px] font-medium">{r.name}</span>
                  <span className="shrink-0 text-[13px] tabular-nums">{r.value}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 rounded-full bg-surface" aria-hidden>
                    <div
                      className="rz-bar h-full rounded-full"
                      style={
                        {
                          width: `${Math.max(2, r.sharePct)}%`,
                          backgroundColor: categoryTone(r.emoji),
                          "--i": i,
                        } as React.CSSProperties
                      }
                    />
                  </div>
                  <span className="shrink-0 text-xs text-ink-2 tabular-nums">{r.note}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const statClass =
  "-mx-2 flex min-h-12 flex-col gap-0.5 rounded-[14px] px-2 py-1.5 text-left outline-none transition-colors duration-[var(--dur-state)] focus-visible:ring-2 focus-visible:ring-ring";

function StatBody({
  dotClass,
  stat,
  chevron,
}: {
  dotClass: string;
  stat: Stat;
  chevron?: "up" | "down";
}) {
  return (
    <>
      <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
        <span className={`size-2 rounded-full ${dotClass}`} aria-hidden />
        {stat.label}
        {chevron && (
          <ChevronDown
            className={cn("size-4 transition-transform", chevron === "up" && "rotate-180")}
            aria-hidden
          />
        )}
      </span>
      <span className="text-[20px] font-medium tabular-nums">{stat.value}</span>
      <span className="text-xs text-ink-2">{stat.hint}</span>
    </>
  );
}
