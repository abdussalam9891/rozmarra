"use client";

import { Check } from "lucide-react";
import { getDict } from "@/lib/i18n";
import { LANGS, THEMES, THEME_HEX, type Lang, type Theme } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const LANG_NAMES: Record<Lang, string> = { hinglish: "Hinglish", english: "English" };

/** Two big cards, each showing a sample line in that language. */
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
            aria-checked={selected}
            onClick={() => onChange(l)}
            className={cn(
              "flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-[14px] px-3.5 py-2 text-left outline-none transition-colors duration-[var(--dur-state)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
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

/** Colour swatches, 4 per row; each has its name under it. */
export function ThemePicker({
  value,
  onChange,
  label,
  names,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
  label: string;
  names: Record<Theme, string>;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1">
      {THEMES.map((th) => {
        const selected = th === value;
        return (
          <button
            key={th}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(th)}
            className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-[14px] py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "flex size-10 items-center justify-center rounded-full text-white",
                selected && "rz-select ring-2 ring-ink ring-offset-2 ring-offset-surface",
              )}
              style={{ backgroundColor: THEME_HEX[th] }}
            >
              {selected && <Check className="size-5" aria-hidden />}
            </span>
            <span className={cn("text-xs", selected ? "font-semibold text-ink" : "text-ink-2")}>
              {names[th]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Shows a theme right away, before the server re-renders with the saved cookie. */
export function previewTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_HEX[theme]);
}
