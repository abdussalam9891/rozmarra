import Link from "next/link";

/**
 * One labelled horizontal bar in a list group: optional leading tile, label
 * and value as text, a thin 6px bar under them on a --sunk track. The text
 * carries identity and value, so nothing depends on colour or hover. The bar
 * grows in with the spring, staggered by `index`. With `href` the whole row is a link.
 */
export function BarRow({
  lead,
  label,
  value,
  note,
  widthPct,
  color = "var(--ink)",
  index = 0,
  href,
  linkLabel,
}: {
  /** Category tile or avatar shown on the left. */
  lead?: React.ReactNode;
  label: React.ReactNode;
  value: string;
  /** e.g. "2 entries" or a change chip, shown before the value. */
  note?: React.ReactNode;
  widthPct: number;
  /** Bar fill, e.g. the category's colour. */
  color?: string;
  /** Position in the list, for the stagger. */
  index?: number;
  /** Where tapping the row goes. */
  href?: string;
  /** The link's full name for screen readers. */
  linkLabel?: string;
}) {
  const body = (
    <>
      {lead}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-base font-medium">{label}</span>
          <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
            {typeof note === "string" ? <span className="text-xs text-ink-2">{note}</span> : note}
            <span className="text-base">{value}</span>
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-sunk" aria-hidden>
          {widthPct > 0 && (
            <div
              className="rz-bar h-full rounded-full"
              style={
                {
                  width: `${widthPct}%`,
                  backgroundColor: color,
                  "--i": index,
                } as React.CSSProperties
              }
            />
          )}
        </div>
      </div>
    </>
  );
  const row = "flex min-h-16 items-center gap-3 py-3 pr-4 pl-3.5";
  return href ? (
    <li>
      <Link
        href={href}
        aria-label={linkLabel}
        className={`${row} outline-none focus-visible:bg-brand-soft active:bg-sunk/60`}
      >
        {body}
      </Link>
    </li>
  ) : (
    <li className={row}>{body}</li>
  );
}
