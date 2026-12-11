"use client";

import { useSyncExternalStore } from "react";
import { Moon, Smartphone, Sun } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { saveThemeAction } from "@/lib/actions/prefs";
import { THEMES, type Theme } from "@/lib/prefs";
import { readTheme, setTheme, subscribeTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const ICONS = { light: Sun, dark: Moon, system: Smartphone };

/** Settings → Theme. Saved on this phone; applies right away, offline too. */
export function ThemePicker({ saved }: { saved: Theme }) {
  const t = useT();
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => readTheme(saved),
    () => saved,
  );

  function pick(next: Theme) {
    if (next === theme) return;
    setTheme(next);
    // Only the backup copy: offline, this phone still remembers the choice.
    saveThemeAction(next).catch(() => undefined);
  }

  return (
    <div className="flex flex-col gap-2.5 p-4">
      <div role="radiogroup" aria-label={t.settings.theme} className="grid grid-cols-3 rounded-full bg-sunk p-1">
        {THEMES.map((value) => {
          const Icon = ICONS[value];
          const selected = value === theme;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => pick(value)}
              className={cn(
                "flex min-h-12 items-center justify-center gap-1.5 rounded-full px-2 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected ? "bg-ink font-semibold text-paper" : "font-medium text-ink-2",
              )}
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              {t.settings.themes[value]}
            </button>
          );
        })}
      </div>
      <p className="text-[13px] text-ink-2">{t.settings.themeHint}</p>
    </div>
  );
}
