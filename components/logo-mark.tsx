import { cn } from "@/lib/utils";

/**
 * The Rozmarra mark (public/icons/icon.svg): house-R in bahi red (lighter on dark) with the
 * haldi ₹ coin. `outline` draws it in one quiet colour (currentColor) for
 * empty states.
 */
export function LogoMark({
  size = 64,
  outline = false,
  className,
  label,
}: {
  size?: number;
  outline?: boolean;
  className?: string;
  /** Accessible name; decorative when omitted. */
  label?: string;
}) {
  const ink = outline ? "currentColor" : "var(--brand-ink)";
  const gold = outline ? "none" : "var(--gold)";
  return (
    <svg
      viewBox="96 110 304 330"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g fill="none" stroke={ink} strokeWidth={46} strokeLinecap="round" strokeLinejoin="round">
        <path d="M178 395 V214" />
        <path d="M122 236 L256 132 L322 182 C392 232 376 318 290 318 L190 318" />
        <path d="M268 318 L374 404" />
      </g>
      {!outline && (
        <g fill={gold}>
          <rect x="236" y="188" width="18" height="18" rx="3" />
          <rect x="258" y="188" width="18" height="18" rx="3" />
          <rect x="236" y="210" width="18" height="18" rx="3" />
          <rect x="258" y="210" width="18" height="18" rx="3" />
        </g>
      )}
      <circle
        cx="170"
        cy="388"
        r="58"
        fill={outline ? "var(--paper)" : gold}
        stroke={outline ? ink : "var(--paper)"}
        strokeWidth={outline ? 14 : 12}
      />
      <g fill="none" stroke={outline ? ink : "var(--coin-ink)"} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round">
        <path d="M146 362 H194" />
        <path d="M146 380 H194" />
        <path d="M156 362 C192 362 192 400 156 400" />
        <path d="M158 400 L190 424" />
      </g>
    </svg>
  );
}
