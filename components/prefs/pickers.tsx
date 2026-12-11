"use client";

import { getDict } from "@/lib/i18n";
import { LANGS, LANG_NAMES, LANG_TAGS, type Lang } from "@/lib/prefs";
import { cn } from "@/lib/utils";

/** Big cards, two per row, each showing a sample line in that language. */
export function LangPicker({
  value,
  onChange,
  label,
}: {
  value: Lang;
  onChange: (lang: Lang) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {LANGS.map((l) => {
        const selected = l === value;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            lang={LANG_TAGS[l]}
            aria-checked={selected}
            onClick={() => onChange(l)}
            className={cn(
              "flex min-h-16 last:odd:col-span-2 flex-col items-start justify-center gap-0.5 rounded-[14px] px-3.5 py-2 text-left outline-none transition-colors duration-[var(--dur-state)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              selected ? "rz-select bg-ink text-paper" : "bg-sunk text-ink",
            )}
          >
            <span className="text-[15px] font-semibold">{LANG_NAMES[l]}</span>
            <span className={cn("text-[13px]", selected ? "text-paper/75" : "text-ink-2")}>
              {getDict(l).start.langSample}
            </span>
          </button>
        );
      })}
    </div>
  );
}
