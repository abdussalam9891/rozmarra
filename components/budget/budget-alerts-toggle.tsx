"use client";

import { useState, useTransition } from "react";
import { Gauge } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { IconBadge, rowClass } from "@/components/settings/settings-ui";
import { SwitchTrack } from "@/components/settings/switch-track";
import { setBudgetAlertsAction } from "@/lib/actions/budget";
import { notify } from "@/lib/notify";

/**
 * Settings → You, under the 8 pm reminder: budget pushes on or off for this
 * person in this home. The daily reminder and the in-app banner stay either way.
 */
export function BudgetAlertsToggle({ initialOn }: { initialOn: boolean }) {
  const t = useT();
  const [on, setOn] = useState(initialOn);
  const [pending, start] = useTransition();

  function toggle() {
    const next = !on;
    start(async () => {
      const res = await setBudgetAlertsAction(next);
      if (!res.ok) {
        notify.error(res.error);
        return;
      }
      setOn(next);
      notify.info(next ? t.budget.alertsOn : t.budget.alertsOff);
    });
  }

  return (
    <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={toggle} className={rowClass}>
      <IconBadge>
        <Gauge className="size-5" aria-hidden />
      </IconBadge>
      <span className="flex flex-1 flex-col">
        <span>{t.budget.alerts}</span>
        <span className="text-sm text-ink-2">{t.budget.alertsHint}</span>
      </span>
      <SwitchTrack on={on} />
    </button>
  );
}
