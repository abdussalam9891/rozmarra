"use client";

import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";

/**
 * Opens under the tiles when "Other" is picked: what was it? Optional, and
 * saved as the bill's note, so it needs no network and no extra tap.
 */
export function OtherCategoryField({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (text: string) => void;
  autoFocus: boolean;
}) {
  const t = useT();

  return (
    <div className="rz-enter mx-5 mt-3 flex flex-col gap-2 rounded-[18px] bg-surface p-3">
      <label htmlFor="other_category" className="text-[15px] font-semibold">
        {t.add.otherItem}{" "}
        <span className="text-[13px] font-normal text-ink-2">({t.add.priceOptional})</span>
      </label>
      <Input
        id="other_category"
        autoFocus={autoFocus}
        autoComplete="off"
        maxLength={200}
        placeholder={t.add.otherItemPlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // Keeps it clear of the sticky Save bar when focus scrolls it into view.
        className="h-12 scroll-mb-[calc(var(--tabbar-clear)+7rem)] rounded-[14px] border-transparent bg-sunk px-4 text-base"
      />
    </div>
  );
}
