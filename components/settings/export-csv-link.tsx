"use client";

import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { currentMonthIST, isMonthKey, monthLabel } from "@/lib/dates";

/**
 * "Export CSV" for the month picked on History/Insights (their ?month=),
 * or this month elsewhere.
 */
export function ExportCsvLink() {
  const t = useT();
  const asked = useSearchParams().get("month");
  const current = currentMonthIST();
  const month = asked && isMonthKey(asked) && asked <= current ? asked : current;

  return (
    <a
      href={`/export?month=${month}`}
      download={`rozmarra-${month}.csv`}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border text-base font-medium hover:bg-muted"
    >
      <Download className="size-5" aria-hidden />
      {t.settings.exportCsv(monthLabel(month))}
    </a>
  );
}
