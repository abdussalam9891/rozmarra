import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell/app-shell";
import { RealBackend } from "@/components/backend/real-backend";
import { InstallBanner } from "@/components/pwa/install-banner";
import { OfflineSync } from "@/components/pwa/offline-sync";
import { RecurringRunner } from "@/components/recurring/recurring-runner";
import { SettingsButton, SettingsButtonFallback } from "@/components/settings/settings-button";
import { getCurrentContext } from "@/lib/spaces";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  const { space, user } = ctx;
  if (!space) redirect("/welcome");

  return (
    <RealBackend user={{ id: user.id, name: space.displayName }}>
      <AppShell
        name={space.name}
        action={
          <Suspense fallback={<SettingsButtonFallback />}>
            <SettingsButton />
          </Suspense>
        }
        status={<OfflineSync userId={user.id} />}
        banner={<InstallBanner />}
      >
        {children}
      </AppShell>
      <RecurringRunner spaceId={space.id} />
    </RealBackend>
  );
}
