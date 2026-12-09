"use client";

import { useLayoutEffect, useRef } from "react";
import { formatINR } from "@/lib/money";

/** Months already counted up this session: the count plays on first view only. */
const played = new Set<string>();

const DURATION = 600;
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

/**
 * A rupee amount (digits only, no ₹) that counts up from 0 over 600ms the first time `playKey`
 * (e.g. the month) is shown. Renders the exact amount; the animation only
 * rewrites the text node in between, in whole rupees, and always ends on the
 * exact value. Off with reduced motion.
 */
export function CountUp({ paise, playKey }: { paise: number; playKey: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const node = ref.current?.firstChild;
    if (!node || played.has(playKey) || paise <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const final = digits(paise);
    const rupees = Math.trunc(paise / 100);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      node.nodeValue = p < 1 ? digits(Math.round(rupees * easeOut(p)) * 100) : final;
      if (p < 1) frame = requestAnimationFrame(tick);
      else played.add(playKey); // only once it has finished (StrictMode re-runs effects)
    };
    node.nodeValue = digits(0);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.nodeValue = final;
    };
  }, [paise, playKey]);

  return <span ref={ref}>{digits(paise)}</span>;
}

/** "₹28,874" → "28,874": the caller draws the small ₹ itself. */
function digits(paise: number): string {
  return formatINR(paise).replace("₹", "");
}
