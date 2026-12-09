"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { CategoryIcon } from "@/components/category-icon";
import type { AddCategory } from "@/lib/add-data";
import { cn } from "@/lib/utils";

type Props = {
  categories: AddCategory[];
  value: string | null;
  onChange: (id: string) => void;
  invalid?: boolean;
};

/** How many tiles show before "More". The list is most-used first. */
const TOP = 6;

/**
 * Three-column grid of icon tiles, most-used six on top, the rest behind
 * "More". A selected category below the fold keeps the grid open.
 */
export function CategoryChips({ categories, value, onChange, invalid }: Props) {
  const t = useT();
  const [moreOpen, setMoreOpen] = useState(false);
  const selectedIndex = categories.findIndex((c) => c.id === value);
  const showAll = moreOpen || selectedIndex >= TOP;
  const shown = showAll ? categories : categories.slice(0, TOP);
  const hasMore = categories.length > TOP;

  return (
    <fieldset className="min-w-0 px-5">
      <legend
        className={cn("eyebrow mb-3", invalid && !value && "text-danger")}
      >
        {t.add.categoryLegend}
      </legend>
      <div role="radiogroup" aria-invalid={invalid || undefined} className="grid grid-cols-3 gap-2">
        {shown.map((c) => {
          const selected = c.id === value;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(c.id)}
              className={cn(
                "flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[18px] px-1.5 py-2.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "transition-[scale,background-color,color] duration-[var(--dur-state)]",
                selected ? "rz-select bg-ink text-paper" : "bg-surface text-ink",
                invalid && !value && "ring-1 ring-danger/40",
              )}
            >
              <CategoryIcon emoji={c.emoji} inverted={selected} />
              <span className="line-clamp-2 text-[13px] leading-[1.2] font-medium">{c.name}</span>
            </button>
          );
        })}
      </div>
      {hasMore && selectedIndex < TOP && (
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={showAll}
          className="mt-1 -mb-2 flex h-12 items-center gap-1 text-[13px] font-medium text-ink-2 outline-none focus-visible:underline"
        >
          {showAll ? t.add.fewerCategories : t.add.moreCategories}
          <ChevronDown
            className={cn(
              "size-4 transition-transform duration-[var(--dur-state)]",
              showAll && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      )}
    </fieldset>
  );
}
