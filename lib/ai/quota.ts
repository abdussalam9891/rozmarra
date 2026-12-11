// Server only.
import { todayIST, type ISODate } from "@/lib/dates";

/**
 * The provider's own daily quota (Gemini's free tier, shared by the whole app).
 * Once it's used up, the AI is skipped for the rest of the IST day. In memory:
 * each server instance finds out for itself, at the cost of one refused request.
 */
let usedUpOn: ISODate | null = null;

export const markQuotaUsedUp = (now?: Date) => void (usedUpOn = todayIST(now));
export const isQuotaUsedUp = (now?: Date) => usedUpOn === todayIST(now);
/** For tests. */
export const resetQuota = () => void (usedUpOn = null);
