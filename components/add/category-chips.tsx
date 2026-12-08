"use client";

import { useT } from "@/components/i18n/i18n-provider";
import type { AddCategory } from "@/lib/add-data";
import { cn } from "@/lib/utils";

type Props = {
  categories: AddCategory[];
  value: string | null;
  onChange: (id: string) => void;
  invalid?: boolean;
};

/** Two rows of chips that scroll sideways; most-used first (column by column). */
export function CategoryChips({ categories, value, onChange, invalid }: Props) {
  const t = useT();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 px-4 text-sm font-medium text-muted-foreground">
        {t.add.categoryLegend}
      </legend>
      <div
        role="radiogroup"
        aria-invalid={invalid || undefined}
        className="grid auto-cols-max grid-flow-col grid-rows-2 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
      >
        {categories.map((c) => {
          const selected = c.id === value;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(c.id)}
              className={cn(
                "flex h-12 items-center gap-1.5 rounded-full border px-4 text-base whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background active:bg-muted",
                invalid && !value && "border-destructive/60",
              )}
            >
              <span aria-hidden>{c.emoji}</span>
              {c.name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
