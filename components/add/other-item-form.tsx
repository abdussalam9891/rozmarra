"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";

/** Opens under the "Other item" tile: what was it? The name is optional. */
export function OtherItemForm({ busy, onAdd }: { busy: boolean; onAdd: (name: string) => void }) {
  const t = useT();
  const [name, setName] = useState("");

  return (
    <div className="rz-enter flex flex-col gap-2 rounded-[18px] bg-surface p-3">
      <label htmlFor="other_item" className="text-[15px] font-semibold">
        {t.add.otherItem}
      </label>
      <Input
        id="other_item"
        autoFocus
        autoComplete="off"
        enterKeyHint="done"
        maxLength={60}
        placeholder={t.add.otherItemPlaceholder}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          // Inside the bill's form: Enter must add the item, not save the bill.
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (!busy) onAdd(name);
        }}
        // Keeps the button below it clear of the sticky Save bar too.
        className="h-12 scroll-mb-[calc(var(--tabbar-clear)+10rem)] rounded-[14px] border-transparent bg-sunk px-4 text-base"
      />
      <button
        type="button"
        onClick={() => onAdd(name)}
        disabled={busy}
        className="min-h-12 rounded-full bg-ink px-4 text-[15px] font-semibold break-words text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:bg-sunk disabled:text-ink-3"
      >
        {busy ? t.add.adding : name.trim() ? t.add.addNew(name.trim()) : t.add.otherItemSkip}
      </button>
    </div>
  );
}
