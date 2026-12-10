"use client";

import { Download } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { monthLabel, type MonthKey } from "@/lib/dates";
import { IconBadge, RowChevron, rowClass } from "./settings-ui";

/** "Export CSV" row for one month (the one picked on History/Insights, or this month). */
export function ExportCsvLink({ month }: { month: MonthKey | "all" }) {
  const t = useT();

  return (
    <a href={`/export?month=${month}`} download={`rozmarra-${month}.csv`} className={rowClass}>
      <IconBadge>
        <Download className="size-5" aria-hidden />
      </IconBadge>
      <span className="flex-1">
        {month === "all" ? t.settings.exportAll : t.settings.exportCsv(monthLabel(month, t.dates))}
      </span>
      <RowChevron />
    </a>
  );
}
