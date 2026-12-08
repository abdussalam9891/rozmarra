import Link from "next/link";
import type { MonthKey } from "@/lib/dates";
import { firstName, historyHref, type HistoryFeed, type HistoryFilters } from "@/lib/history";
import type { SpaceMember } from "@/lib/spaces";
import { cn } from "@/lib/utils";

const chip =
  "flex h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const on = "border-primary bg-primary text-primary-foreground";
const off = "border-border bg-background active:bg-muted";

/**
 * Sab · members · categories used this month. Member and category filters
 * combine; tapping an active chip clears it. Plain links, so they work
 * before JS loads and the URL can be shared.
 */
export function FilterChips({
  filters,
  currentMonth,
  members,
  categories,
  myId,
}: {
  filters: HistoryFilters;
  currentMonth: MonthKey;
  members: SpaceMember[];
  categories: HistoryFeed["categories"];
  myId: string;
}) {
  const none = !filters.member && !filters.category;
  const showMembers = members.length > 1;

  return (
    <div className="flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Filter">
      <Link
        href={historyHref(filters, currentMonth, { member: null, category: null })}
        aria-current={none ? "true" : undefined}
        className={cn(chip, none ? on : off)}
      >
        Sab
      </Link>

      {showMembers &&
        members.map((m) => {
          const active = filters.member === m.userId;
          return (
            <Link
              key={m.userId}
              href={historyHref(filters, currentMonth, { member: active ? null : m.userId })}
              aria-current={active ? "true" : undefined}
              className={cn(chip, active ? on : off)}
            >
              {m.userId === myId ? "Main" : firstName(m.displayName)}
            </Link>
          );
        })}

      {showMembers && categories.length > 0 && (
        <span aria-hidden className="my-3 w-px shrink-0 bg-border" />
      )}

      {categories.map((c) => {
        const active = filters.category === c.id;
        return (
          <Link
            key={c.id}
            href={historyHref(filters, currentMonth, { category: active ? null : c.id })}
            aria-current={active ? "true" : undefined}
            className={cn(chip, active ? on : off)}
          >
            <span aria-hidden>{c.emoji}</span>
            {c.name}
          </Link>
        );
      })}
    </div>
  );
}
