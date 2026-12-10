import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import type { MonthKey } from "@/lib/dates";
import type { Dict } from "@/lib/i18n";
import { firstName, historyHref, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import type { SpaceMember } from "@/lib/spaces";
import { cn } from "@/lib/utils";

/* Quiet 36px pill inside a 48px-tall link (thumb target). */
const chip = "group flex h-12 shrink-0 items-center outline-none";
const pill =
  "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors duration-[var(--dur-state)] group-focus-visible:ring-2 group-focus-visible:ring-ring";
const on = "bg-ink font-semibold text-paper";
const off = "bg-sunk font-medium text-ink-2";

/**
 * Sab · members · categories used this month. Member and category filters
 * combine; tapping an active chip clears it. Plain links, so they work
 * before JS loads and the URL can be shared. Takes `t` as a prop so it renders
 * on the server (app) and in the browser (demo).
 */
export function FilterChips({
  t,
  historyPath,
  filters,
  currentMonth,
  members,
  categories,
  myId,
}: {
  t: Dict;
  historyPath: string;
  filters: HistoryFilters;
  currentMonth: MonthKey;
  members: SpaceMember[];
  categories: HistoryFeed["categories"];
  myId: string;
}) {
  const href = (patch: Partial<HistoryFilters>) => historyHref(filters, currentMonth, patch, historyPath);
  const none = !filters.member && !filters.category;
  const showMembers = members.length > 1;

  return (
    <div
      className="rz-enter rz-enter-1 mt-2 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]"
      aria-label={t.history.filterAria}
    >
      <Link
        href={href({ member: null, category: null })}
        aria-current={none ? "true" : undefined}
        className={chip}
      >
        <span className={cn(pill, none ? on : off)}>{t.history.all}</span>
      </Link>

      {showMembers &&
        members.map((m) => {
          const active = filters.member === m.userId;
          return (
            <Link
              key={m.userId}
              href={href({ member: active ? null : m.userId })}
              aria-current={active ? "true" : undefined}
              className={chip}
            >
              <span className={cn(pill, active ? on : off)}>
                {m.userId === myId ? t.history.me : firstName(m.displayName, t.common.someone)}
              </span>
            </Link>
          );
        })}

      {showMembers && categories.length > 0 && (
        <span aria-hidden className="mx-1 my-4 w-px shrink-0 bg-[rgba(20,32,26,0.14)]" />
      )}

      {categories.map((c) => {
        const active = filters.category === c.id;
        return (
          <Link
            key={c.id}
            href={href({ category: active ? null : c.id })}
            aria-current={active ? "true" : undefined}
            className={chip}
          >
            <span className={cn(pill, "pl-1.5", active ? on : off)}>
              <CategoryIcon emoji={c.emoji} size={24} inverted={active} />
              {c.name}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
