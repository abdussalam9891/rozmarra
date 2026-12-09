"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Item picture with an emoji fallback (no image yet, or it failed to load). */
export function ItemVisual({
  emoji,
  imageUrl,
  className,
}: {
  emoji: string;
  imageUrl: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      // Plain <img>: item pictures can come from any https host, and next/image needs each host whitelisted.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={cn("size-8 object-contain", className)}
      />
    );
  }
  return (
    <span aria-hidden className={cn("text-2xl leading-none", className)}>
      {emoji}
    </span>
  );
}
