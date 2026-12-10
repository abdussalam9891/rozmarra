import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { InstallBanner } from "@/components/pwa/install-banner";
import { OfflineSync } from "@/components/pwa/offline-sync";
import { RecurringRunner } from "@/components/recurring/recurring-runner";
import { SettingsButton, SettingsButtonFallback } from "@/components/settings/settings-button";
import { getCurrentContext } from "@/lib/spaces";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  const { space } = ctx;
  if (!space) redirect("/welcome");

  return (
    <div className="flex min-h-dvh flex-col">
      {/* On paper, no border: the content scrolls under a soft paper veil. */}
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-md items-center justify-between gap-3 px-5">
          <p className="font-display truncate text-[22px]">{space.name}</p>
          <Suspense fallback={<SettingsButtonFallback />}>
            <SettingsButton />
          </Suspense>
        </div>
        <OfflineSync />
      </header>

      <InstallBanner />

      {/* Clears the floating tab bar, plus breathing room. */}
      <div className="flex flex-1 flex-col pb-[calc(var(--tabbar-clear)+1rem)]">
        {children}
      </div>

      <BottomNav />
      <RecurringRunner spaceId={space.id} />
    </div>
  );
}
