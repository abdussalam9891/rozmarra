"use client";

import { Minus, Plus } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import type { AddItem } from "@/lib/add-data";
import { UNIT_LABELS, linePrice, type DraftLine } from "@/lib/bill-draft";
import { ItemVisual } from "./item-visual";

type Props = {
  item: AddItem;
  line: DraftLine;
  onStep: (dir: 1 | -1) => void;
  onPriceChange: (text: string) => void;
};

/**
 * A picked item, in two rows so it fits 360px:
 *   [emoji] Name ............ [ − 1 pkt + ]
 *           Price ₹[ 35 ]
 */
export function ItemLine({ item, line, onStep, onPriceChange }: Props) {
  const t = useT();
  const invalid = linePrice(line).invalid;
  const qtyText = `${line.qty} ${UNIT_LABELS[line.unit]}`;
  const priceId = `price_${item.id}`;

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-center gap-2">
        <ItemVisual emoji={item.emoji} imageUrl={item.imageUrl} className="w-8 shrink-0 text-center" />
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{item.name}</span>

        <div className="flex shrink-0 items-center rounded-full bg-sunk">
          <button
            type="button"
            onClick={() => onStep(-1)}
            aria-label={t.add.decrease(item.name)}
            className="flex size-12 items-center justify-center rounded-l-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <span aria-live="polite" className="min-w-14 text-center text-[13px] font-semibold tabular-nums">
            {qtyText}
          </span>
          <button
            type="button"
            onClick={() => onStep(1)}
            aria-label={t.add.increase(item.name)}
            className="flex size-12 items-center justify-center rounded-r-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 pl-10">
        <label htmlFor={priceId} className="text-[13px] text-ink-2">
          {t.add.price}
        </label>
        <div className="relative w-28">
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px] text-ink-3"
          >
            ₹
          </span>
          <Input
            id={priceId}
            inputMode="numeric"
            autoComplete="off"
            placeholder={t.add.priceOptional}
            value={line.priceText}
            onChange={(e) => onPriceChange(e.target.value)}
            aria-invalid={invalid || undefined}
            className="h-12 rounded-[14px] border-transparent bg-sunk pl-7 text-base tabular-nums placeholder:text-[13px] placeholder:text-ink-3"
          />
        </div>
        {invalid && (
          <span role="alert" className="text-[13px] text-danger">
            {t.add.priceInvalid}
          </span>
        )}
      </div>
    </li>
  );
}
