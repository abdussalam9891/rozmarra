/**
 * The 8 pm cron's budget alerts. For every home with a budget this month:
 * which levels it has reached that haven't gone out yet; they are recorded
 * (budget_alerts, once a month each) and the most serious one is pushed to the
 * members who keep budget alerts on, in each phone's language. The text is
 * family-wide and never says who spent.
 *
 * Recorded before sending: a failed push is not retried, but nothing is ever
 * sent twice.
 */
import { budgetAlertLevels, budgetStatus, isBudgetLevel, topLevel, type BudgetLevel } from "@/lib/budget";
import { monthKeyOf, type ISODate } from "@/lib/dates";
import { getDict } from "@/lib/i18n";
import { parseLang } from "@/lib/prefs";

export type BudgetCandidate = {
  space_id: string;
  /** First day of the month, "YYYY-MM-DD". */
  month: string;
  amount_paise: number;
  spent_paise: number;
  sent: string[];
};

export type PushTarget = { id: string; endpoint: string; p256dh: string; auth: string; lang: string };

export type BudgetAlertIO = {
  candidates(): Promise<BudgetCandidate[]>;
  /** Records the levels; returns the ones that weren't recorded before. */
  claim(spaceId: string, month: string, levels: BudgetLevel[]): Promise<string[]>;
  targets(spaceId: string): Promise<PushTarget[]>;
  /** Sends one push; resolves false when the subscription is gone (404/410). */
  send(target: PushTarget, payload: string): Promise<boolean>;
};

/** Levels reached now and not sent yet this month, most serious first. */
export function newLevels(c: BudgetCandidate, today: ISODate): BudgetLevel[] {
  const month = c.month.slice(0, 7);
  if (monthKeyOf(today) !== month || c.amount_paise <= 0) return [];
  const status = budgetStatus({ amountPaise: c.amount_paise, spentPaise: c.spent_paise, month, today });
  return budgetAlertLevels(status).filter((l) => !c.sent.includes(l));
}

/** The push for a level, in one language: "Ghar ka budget 80% ho gaya · 12 din baaki". */
export function budgetPushPayload(level: BudgetLevel, daysLeft: number, lang: string): string {
  const t = getDict(parseLang(lang));
  return JSON.stringify({
    title: t.budget.pushTitle,
    body: `${t.budget.push[level]} · ${t.budget.daysLeft(daysLeft)}`,
    url: "/insights#budget",
    // Not the daily reminder's tag: both go out at 8 pm and neither may replace the other.
    tag: "rz-budget",
  });
}

export async function runBudgetAlerts(io: BudgetAlertIO, today: ISODate) {
  let homes = 0;
  let sent = 0;
  const gone: string[] = [];

  for (const c of await io.candidates()) {
    const levels = newLevels(c, today);
    if (levels.length === 0) continue;
    const claimed = (await io.claim(c.space_id, c.month, levels)).filter(isBudgetLevel);
    const level = topLevel(claimed);
    if (!level) continue; // another run got there first
    homes++;

    const month = c.month.slice(0, 7);
    const { daysLeft } = budgetStatus({ amountPaise: c.amount_paise, spentPaise: c.spent_paise, month, today });
    const targets = await io.targets(c.space_id);
    await Promise.all(
      targets.map(async (s) => {
        if (await io.send(s, budgetPushPayload(level, daysLeft, s.lang))) sent++;
        else gone.push(s.id);
      }),
    );
  }
  return { homes, sent, gone };
}
