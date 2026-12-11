"use client";

import { useT } from "@/components/i18n/i18n-provider";

const button =
  "h-12 flex-1 rounded-full px-3 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** A 2nd category was tapped on a bill with items. Items belong to one bill, so a split can't keep them. */
export function SplitAsk({ onRemove, onKeep }: { onRemove: () => void; onKeep: () => void }) {
  const t = useT();
  return (
    <div
      role="group"
      aria-labelledby="split_ask"
      className="rz-enter mx-5 mt-3 flex flex-col gap-3 rounded-[18px] bg-surface p-3"
    >
      <p id="split_ask" role="status" className="text-[15px] font-semibold">
        {t.add.splitAsk}
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={onKeep} className={`${button} bg-sunk text-ink`}>
          {t.add.splitKeepItems}
        </button>
        <button type="button" onClick={onRemove} className={`${button} bg-ink text-paper`}>
          {t.add.splitRemoveItems}
        </button>
      </div>
    </div>
  );
}
