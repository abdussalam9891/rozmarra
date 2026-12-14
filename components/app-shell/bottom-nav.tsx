"use client";

import { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ChartPie, History, Plus } from "lucide-react";
import { useBackend } from "@/components/backend/backend-provider";
import { useT } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "add", Icon: Plus },
  { key: "history", Icon: History },
  { key: "insights", Icon: ChartPie },
] as const;

/**
 * A floating pill, 12px off the sides and bottom. One red indicator sits
 * behind the active tab and slides (transform, spring) to the tapped tab at
 * once, before the next screen arrives.
 */
export function BottomNav() {
  const pathname = usePathname();
  const t = useT();
  const { paths } = useBackend();
  // The tab tapped from this pathname; ignored once the pathname changes.
  const [tapped, setTapped] = useState<{ index: number; from: string } | null>(null);

  // Exact match first: the demo's Add tab ("/demo") is also a prefix of its other tabs.
  const exact = TABS.findIndex(({ key }) => pathname === paths[key]);
  const activeIndex =
    exact >= 0
      ? exact
      : TABS.findLastIndex(({ key }) => pathname.startsWith(`${paths[key]}/`));
  const shownIndex = tapped && tapped.from === pathname ? tapped.index : activeIndex;

  return (
    <nav
      aria-label={t.nav.aria}
      className="rz-tabbar fixed inset-x-3 bottom-[calc(var(--tabbar-gap)+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[calc(28rem-1.5rem)] rounded-full bg-surface/92 shadow-float backdrop-blur-xl"
    >
      <ul className="relative grid h-[var(--tabbar-h)] grid-cols-3 p-1.5">
        {shownIndex >= 0 && (
          <li
            aria-hidden
            className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem)/3)] rounded-full bg-brand transition-transform duration-[var(--dur-enter)] ease-[var(--ease-spring)]"
            style={{ transform: `translateX(${shownIndex * 100}%)` }}
          />
        )}
        {TABS.map(({ key, Icon }, i) => {
          const active = i === activeIndex;
          const shown = i === shownIndex;
          return (
            <li key={key} className="relative">
              <Link
                href={paths[key]}
                aria-current={active ? "page" : undefined}
                // Changing tab clears any toast (components/ui/toast-dismisser.tsx).
                data-tab
                onClick={() => setTapped({ index: i, from: pathname })}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-xs font-medium outline-none transition-colors duration-[var(--dur-state)] focus-visible:ring-2 focus-visible:ring-ring",
                  shown ? "text-primary-foreground" : "text-ink-2",
                )}
              >
                <TabContent Icon={Icon} label={t.nav[key]} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Inside the tab's Link, so the icon can show the navigation is under way. */
function TabContent({ Icon, label }: { Icon: (typeof TABS)[number]["Icon"]; label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <Icon className={cn("size-[22px]", pending && "animate-pulse")} strokeWidth={1.9} aria-hidden />
      <span className="leading-none">{label}</span>
    </>
  );
}
