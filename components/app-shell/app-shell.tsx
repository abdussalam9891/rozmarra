import { BottomNav } from "./bottom-nav";
import { HeaderBudgetSlot, HeaderTodaySlot } from "./header-today";

/** Header (home name + one action), the screen, and the tab bar. Used by the app and the demo. */
export function AppShell({
  name,
  action,
  status,
  banner,
  children,
}: {
  name: string;
  /** Right side of the header: Settings, or Login in the demo. */
  action: React.ReactNode;
  /** Thin line inside the sticky header, e.g. the offline status. */
  status?: React.ReactNode;
  /** Between the header and the screen. */
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* On paper, no border: the content scrolls under a soft paper veil. */}
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-md items-center justify-between gap-3 px-5">
          <div className="min-w-0">
            <p className="font-display truncate text-[22px]">{name}</p>
            <HeaderTodaySlot />
          </div>
          {action}
        </div>
        <HeaderBudgetSlot />
        {status}
      </header>

      {banner}

      {/* Clears the floating tab bar, plus breathing room. */}
      <div className="flex flex-1 flex-col pb-[calc(var(--tabbar-clear)+1rem)]">{children}</div>

      <BottomNav />
    </div>
  );
}
