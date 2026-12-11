// Server only.

/**
 * Gemini's daily quota (free tier, shared by the whole app). Once it's used up,
 * the AI is skipped until Google resets it, at midnight Pacific time: 12:30 IST
 * in summer, 13:30 in winter. Not an IST day on purpose: a quota used up in the
 * evening would otherwise switch the AI off for all of the next day too.
 *
 * In memory: each server instance finds out for itself, at the cost of one
 * refused request.
 */
let usedUpOn: string | null = null;

const pacificDay = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const markQuotaUsedUp = (now = new Date()) => void (usedUpOn = pacificDay.format(now));
export const isQuotaUsedUp = (now = new Date()) => usedUpOn === pacificDay.format(now);
/** For tests. */
export const resetQuota = () => void (usedUpOn = null);
