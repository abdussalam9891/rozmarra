"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartPie, History, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/add", label: "Add", Icon: Plus },
  { href: "/history", label: "History", Icon: History },
  { href: "/insights", label: "Insights", Icon: ChartPie },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 w-full max-w-md grid-cols-3">
        {TABS.map(({ href, label, Icon }) => {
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
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
