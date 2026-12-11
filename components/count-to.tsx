"use client";

import { useLayoutEffect, useRef } from "react";
import { formatINR } from "@/lib/money";

const DURATION = 600;
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

/**
 * A line with an amount in it that counts to its new value whenever the amount
 * changes. It starts still, or from `from` the first time. React renders the
 * exact text; only the text node is rewritten in between, in whole rupees.
 * Off with reduced motion.
 */
export function CountTo({
  paise,
  format,
  from = paise,
}: {
  paise: number;
  /** Puts the formatted amount into its line: "25 cheezein · ₹5,289". */
  format: (amount: string) => string;
  from?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  /** What is on screen right now. */
  const shown = useRef(from);

  useLayoutEffect(() => {
    const node = ref.current?.firstChild;
    const start = shown.current;
    if (!node || start === paise) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.current = paise;
      return;
    }
    const show = (value: number) => {
      shown.current = value;
      node.nodeValue = format(formatINR(value));
    };
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - began) / DURATION));
      show(p < 1 ? Math.round((start + (paise - start) * easeOut(p)) / 100) * 100 : paise);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    show(start);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paise, format]);

  return <span ref={ref}>{format(formatINR(paise))}</span>;
}
