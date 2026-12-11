"use client";

import { useT } from "@/components/i18n/i18n-provider";
import { CategoryIcon } from "@/components/category-icon";
import { Input } from "@/components/ui/input";
import type { AddCategory } from "@/lib/add-data";
import { formatINR, paiseToInputValue } from "@/lib/money";
import { splitProblem, type Split } from "@/lib/split";
import { cn } from "@/lib/utils";

/** The input's element id, so the form can put the cursor in the box to fix. */
export const splitInputId = (categoryId: string) => `split_${categoryId}`;

type Props = {
  categories: AddCategory[];
  split: Split;
  texts: Record<string, string>;
  onType: (id: string, text: string) => void;
  onLeave: (id: string) => void;
  /** Save was tapped while the split wasn't right: say what to do. */
  tried: boolean;
};

/** Opens under the tiles when 2+ categories are picked: how much went to each. The last box fills itself. */
export function SplitAmounts({ categories, split, texts, onType, onLeave, tried }: Props) {
  const t = useT();
  const problem = splitProblem(split);
  const { left } = split;
  // A missing bill total is said next to the big amount, not here.
  const help = tried && problem && problem.code !== "amountMissing" ? t.err[problem.code] : null;

  return (
    <fieldset className="rz-enter mx-5 mt-3 min-w-0 rounded-[18px] bg-surface p-3">
      <legend className="sr-only">{t.add.splitLegend}</legend>
      {/* Up here, not under the boxes: with 3+ categories that spot is behind the Save bar. */}
      <div className="mb-2 text-[15px] font-semibold">
        <div className="flex items-baseline justify-between gap-3">
          <p aria-hidden>{t.add.splitLegend}</p>
          <p id="split_left" aria-live="polite" className={cn("tabular-nums", tried ? "text-danger" : "text-up-ink")}>
            {left !== null &&
              left !== 0 &&
              (left > 0 ? t.add.splitLeft(formatINR(left)) : t.add.splitOver(formatINR(-left)))}
          </p>
        </div>
        <p id="split_help" aria-live="polite" className="text-[13px] font-normal text-danger">
          {help}
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {split.parts.map((part) => {
          const category = categories.find((c) => c.id === part.id);
          if (!category) return null;
          const id = splitInputId(part.id);
          return (
            <li key={part.id} className="flex items-center gap-2.5">
              <CategoryIcon emoji={category.emoji} size={32} />
              <label htmlFor={id} className="line-clamp-2 min-w-0 flex-1 text-[15px] leading-tight">
                {category.name}
              </label>
              <div className="relative w-32 shrink-0">
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px] text-ink-3"
                >
                  ₹
                </span>
                <Input
                  id={id}
                  inputMode="numeric"
                  autoComplete="off"
                  enterKeyHint="done"
                  placeholder="0"
                  value={
                    part.auto
                      ? part.paise === null
                        ? ""
                        : paiseToInputValue(part.paise)
                      : (texts[part.id] ?? "")
                  }
                  onChange={(e) => onType(part.id, e.target.value)}
                  onBlur={() => onLeave(part.id)}
                  aria-invalid={part.invalid || (tried && problem?.id === part.id) || undefined}
                  aria-describedby="split_left split_help"
                  // Keeps it clear of the sticky Save bar when focus scrolls it into view.
                  className="h-12 scroll-mb-[calc(var(--tabbar-clear)+9rem)] rounded-[14px] border-transparent bg-sunk pl-7 text-base tabular-nums placeholder:text-ink-3"
                />
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
