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
              "flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected ? "border-primary bg-primary/10" : "border-border active:bg-muted",
            )}
          >
            <span className={cn("text-base font-semibold", selected && "text-primary")}>
              {LANG_NAMES[l]}
            </span>
            <span className="text-xs text-muted-foreground">{getDict(l).start.langSample}</span>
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
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
      {THEMES.map((th) => {
        const selected = th === value;
        return (
          <button
            key={th}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(th)}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted"
          >
            <span
              className={cn(
                "flex size-10 items-center justify-center rounded-full text-white",
                selected && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
              )}
              style={{ backgroundColor: THEME_HEX[th] }}
            >
              {selected && <Check className="size-5" aria-hidden />}
            </span>
            <span className={cn("text-xs", selected ? "font-semibold" : "text-muted-foreground")}>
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
