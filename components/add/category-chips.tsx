"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { CategoryIcon } from "@/components/category-icon";
import type { AddCategory } from "@/lib/add-data";
import { cn } from "@/lib/utils";

type Props = {
  categories: AddCategory[];
  /** Picked category ids. */
  value: string[];
  /** Several can be picked, and a tap on a picked one unpicks it. */
  multiple: boolean;
  onChange: (id: string) => void;
  /** Save was tapped without a category: say so right above the tiles and outline them. */
  invalid?: boolean;
  ref?: React.Ref<HTMLFieldSetElement>;
};

/** How many tiles show before "More". The list is most-used first. */
const TOP = 6;

/**
 * Three-column grid of icon tiles, most-used six on top, the rest behind
 * "More". A selected category below the fold keeps the grid open.
 */
export function CategoryChips({ categories, value, multiple, onChange, invalid, ref }: Props) {
  const t = useT();
  const missing = invalid && value.length === 0;
  const [moreOpen, setMoreOpen] = useState(false);
  const pickedBelow = categories.slice(TOP).some((c) => value.includes(c.id));
  const showAll = moreOpen || pickedBelow;
  const shown = showAll ? categories : categories.slice(0, TOP);
  const hasMore = categories.length > TOP;

  return (
    <fieldset
      ref={ref}
      // Focused by the form when the category is missing: screen readers then read the legend.
      tabIndex={-1}
      // The margins keep it clear of the sticky header and Save bar when scrolled into view.
      className="min-w-0 scroll-mt-20 scroll-mb-[calc(var(--tabbar-clear)+6rem)] px-5 outline-none"
    >
      <legend
        className={cn("mb-3", missing ? "text-[17px] font-semibold text-danger" : "eyebrow")}
      >
        {missing ? t.err.categoryRequired : t.add.categoryLegend}
      </legend>
      <div
        role={multiple ? "group" : "radiogroup"}
        aria-invalid={missing || undefined}
        className="grid grid-cols-3 gap-2"
      >
        {shown.map((c) => {
          const selected = value.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              role={multiple ? "checkbox" : "radio"}
              aria-checked={selected}
              onClick={() => onChange(c.id)}
              className={cn(
                "flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[18px] px-1.5 py-2.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "transition-[scale,background-color,color] duration-[var(--dur-state)]",
                selected ? "rz-select bg-ink text-paper" : "bg-surface text-ink",
                missing && "ring-2 ring-danger",
              )}
            >
              <CategoryIcon emoji={c.emoji} inverted={selected} />
              <span className="line-clamp-2 text-[13px] leading-[1.2] font-medium">{c.name}</span>
            </button>
          );
        })}
      </div>
      {hasMore && !pickedBelow && (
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
