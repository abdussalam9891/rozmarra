/**
 * One labelled horizontal bar: label and value as text above a thin bar.
 * Single series, so one hue and no legend; the text carries identity and value,
 * so nothing depends on colour or hover (this is a phone screen).
 */
export function BarRow({
  label,
  value,
  note,
  widthPct,
}: {
  label: React.ReactNode;
  value: string;
  /** e.g. "↑18%", shown after the value in muted text. */
  note?: string | null;
  widthPct: number;
}) {
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-base">
        <span className="min-w-0 truncate">{label}</span>
        <span className="shrink-0 tabular-nums">
          <span className="font-semibold">{value}</span>
          {note && <span className="ml-2 text-sm text-muted-foreground">{note}</span>}
        </span>
      </div>
      {/* Bar: square at the baseline, 4px rounded at the data end. */}
      <div className="h-2 w-full" aria-hidden>
        {widthPct > 0 && (
          <div className="h-full rounded-r-[4px] bg-primary" style={{ width: `${widthPct}%` }} />
        )}
      </div>
    </li>
  );
}
