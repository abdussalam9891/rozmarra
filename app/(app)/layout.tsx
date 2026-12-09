import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { InstallBanner } from "@/components/pwa/install-banner";
import { OfflineSync } from "@/components/pwa/offline-sync";
import { SettingsButton, SettingsButtonFallback } from "@/components/settings/settings-button";
import { getCurrentContext } from "@/lib/spaces";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  const { space } = ctx;
  if (!space) redirect("/welcome");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between gap-2 px-4">
          <p className="truncate text-lg font-semibold">{space.name}</p>
          <Suspense fallback={<SettingsButtonFallback />}>
            <SettingsButton />
          </Suspense>
        </div>
        <OfflineSync />
      </header>

      <InstallBanner />

      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))]">
        {children}
      </div>

      <BottomNav />
    </div>
  );
}
