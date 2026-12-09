"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ChartPie, History, Plus } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/add", key: "add", Icon: Plus },
  { href: "/history", key: "history", Icon: History },
  { href: "/insights", key: "insights", Icon: ChartPie },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav
      aria-label={t.nav.aria}
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 w-full max-w-md grid-cols-3">
        {TABS.map(({ href, key, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-full flex-col items-center justify-center gap-0.5 text-xs font-medium outline-none transition-colors focus-visible:bg-muted active:bg-muted",
                  active ? "text-primary" : "text-muted-foreground",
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

/**
 * Inside the tab's Link, so it can see the navigation start: the tapped tab
 * turns primary and its icon pops at once, before the next screen arrives.
 */
function TabContent({ Icon, label }: { Icon: (typeof TABS)[number]["Icon"]; label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span
        className={cn(
          "flex h-8 w-14 items-center justify-center rounded-full transition-all group-active:scale-90",
          pending && "bg-primary/10 text-primary",
        )}
      >
        <Icon className={cn("size-6", pending && "animate-pulse")} aria-hidden />
      </span>
      <span className={cn(pending && "text-primary")}>{label}</span>
    </>
  );
}
