"use client";

import { useRef } from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

/** Past this many px the row goes when the finger lifts. */
const REMOVE_AT = 96;
const OUT_MS = 180;

/**
 * Swipe left to remove. The finger moves the row directly (no re-render), and
 * an up-down drag still scrolls the page. The × button does the same thing for
 * everyone who doesn't swipe.
 */
export function SwipeRow({
  onRemove,
  className,
  children,
}: {
  onRemove: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const row = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  // The tap that ends a swipe must not also press what was under the finger.
  const swiped = useRef(false);

  function move(dx: number, ms: number) {
    if (!row.current || !under.current) return;
    row.current.style.transition = ms ? `transform ${ms}ms var(--ease-out)` : "none";
    row.current.style.transform = dx ? `translateX(${dx}px)` : "";
    under.current.style.opacity = dx ? "1" : "0";
  }

  function end(removed: boolean) {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    if (removed && d.dx <= -REMOVE_AT) {
      move(-(row.current?.offsetWidth ?? 400) - 20, OUT_MS);
      setTimeout(onRemove, OUT_MS);
    } else {
      move(0, OUT_MS);
    }
  }

  return (
    <div className="relative overflow-hidden rounded-[18px]">
      <div
        ref={under}
        aria-hidden
        className="absolute inset-px flex items-center justify-end gap-2 rounded-[18px] bg-danger pr-5 text-[13px] font-semibold text-danger-foreground opacity-0"
      >
        <Trash2 className="size-5" />
        {t.history.delete}
      </div>
      <div
        ref={row}
        className={cn("relative touch-pan-y rounded-[18px]", className)}
        onPointerDown={(e) => {
          swiped.current = false;
          if (e.pointerType === "mouse") return;
          drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          d.dx = Math.min(0, e.clientX - d.x);
          if (!d.on) {
            if (d.dx > -10 || Math.abs(e.clientY - d.y) > -d.dx) return;
            d.on = true;
            swiped.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          move(d.dx, 0);
        }}
        onPointerUp={() => end(true)}
        onPointerCancel={() => end(false)}
        onClickCapture={(e) => {
          if (!swiped.current) return;
          swiped.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {children}
      </div>
    </div>
  );
}
