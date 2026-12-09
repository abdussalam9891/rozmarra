/**
 * One labelled horizontal bar inside a card: optional leading badge, label and
 * value as text, a thin bar under them on a faint track. Single series, so one
 * hue and no legend; the text carries identity and value, so nothing depends on
 * colour or hover (this is a phone screen).
 */
export function BarRow({
  lead,
  label,
  value,
  note,
  widthPct,
}: {
  /** Emoji badge or avatar shown on the left. */
  lead?: React.ReactNode;
  label: React.ReactNode;
  value: string;
  /** e.g. "↑18%" or "2 entries", shown under the value in muted text. */
  note?: string | null;
  widthPct: number;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {lead}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-base">{label}</span>
          <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
            {note && <span className="text-xs text-muted-foreground">{note}</span>}
            <span className="text-base font-semibold">{value}</span>
          </span>
        </div>
        {/* Bar: square at the baseline, 4px rounded at the data end. */}
        <div className="h-2 w-full rounded-r-[4px] bg-muted" aria-hidden>
          {widthPct > 0 && (
            <div className="h-full rounded-r-[4px] bg-primary" style={{ width: `${widthPct}%` }} />
          )}
        </div>
      </div>
    </li>
  );
}
