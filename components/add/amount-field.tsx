"use client";

import { groupAmountInput } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<"input"> & {
  value: string;
  invalid?: boolean;
};

/**
 * The hero amount. A real <input> (numeric keyboard, screen readers, paste)
 * lies on top with transparent text; under it the same value is drawn in the
 * serif with Indian grouping (1,24,500), a small ₹, and a brand caret at the
 * end while focused. Each new digit rises in as it's typed.
 */
export function AmountField({ value, invalid, className, ...inputProps }: Props) {
  const shown = groupAmountInput(value);
  // Shrink a little for very long amounts so they stay on one line at 360px.
  const size = shown.length > 11 ? "text-[40px]" : "text-[56px]";

  let digitIndex = 0;
  let sepIndex = 0;
  const chars = [...shown].map((ch) => {
    const isDigit = /\d/.test(ch);
    // Digits keep their key as commas move around them, so only the newest one animates.
    const key = isDigit ? `d${digitIndex++}` : `s${sepIndex++}-${digitIndex}`;
    return (
      <span key={key} className={cn("inline-block", isDigit && "rz-digit")}>
        {ch}
      </span>
    );
  });

  return (
    <div className={cn("rz-amount relative", className)}>
      <input
        {...inputProps}
        value={value}
        aria-invalid={invalid || undefined}
        className="absolute inset-0 z-10 h-full w-full bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
      <div
        aria-hidden
        className={cn(
          "font-display flex h-[68px] items-center whitespace-nowrap tabular-nums",
          size,
          invalid ? "text-danger" : "text-ink",
        )}
      >
        <span className="rupee self-start text-ink-2! pt-[0.28em]">₹</span>
        {value === "" ? (
          <>
            <Caret />
            <span className="text-ink-2">0</span>
          </>
        ) : (
          <>
            {chars}
            <Caret />
          </>
        )}
      </div>
    </div>
  );
}

/** 2px brand caret, shown only while the input is focused (globals.css). */
function Caret() {
  return <span className="rz-caret mx-0.5 h-[0.78em] w-[2px] rounded-full bg-brand-ink" />;
}
