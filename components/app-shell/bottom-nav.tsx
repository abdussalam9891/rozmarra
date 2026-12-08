"use client";

import Link from "next/link";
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
                  "flex h-full flex-col items-center justify-center gap-0.5 text-xs font-medium outline-none focus-visible:bg-muted",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-6" aria-hidden />
                {t.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
