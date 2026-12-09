/**
 * One labelled horizontal bar in a list group: optional leading tile, label
 * and value as text, a thin 6px bar under them on a --sunk track. The text
 * carries identity and value, so nothing depends on colour or hover. The bar
 * grows in with the spring, staggered by `index`.
 */
export function BarRow({
  lead,
  label,
  value,
  note,
  widthPct,
  color = "var(--ink)",
  index = 0,
}: {
  /** Category tile or avatar shown on the left. */
  lead?: React.ReactNode;
  label: React.ReactNode;
  value: string;
  /** e.g. "↑18%" or "2 entries", shown before the value in muted text. */
  note?: string | null;
  widthPct: number;
  /** Bar fill, e.g. the category's colour. */
  color?: string;
  /** Position in the list, for the stagger. */
  index?: number;
}) {
  return (
    <li className="flex min-h-16 items-center gap-3 py-3 pr-4 pl-3.5">
      {lead}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-[15px] font-medium">{label}</span>
          <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
            {note && <span className="text-xs text-ink-2">{note}</span>}
            <span className="text-[15px]">{value}</span>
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
    </li>
  );
}
