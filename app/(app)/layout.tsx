import { redirect } from "next/navigation";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { InstallBanner } from "@/components/pwa/install-banner";
import { OfflineSync } from "@/components/pwa/offline-sync";
import { SettingsSheet } from "@/components/settings/settings-sheet";
import { getPrefs } from "@/lib/i18n/server";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  const { user, spaces, space } = ctx;
  if (!space) redirect("/welcome");

  const [members, { theme }] = await Promise.all([getSpaceMembers(space.id), getPrefs()]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between gap-2 px-4">
          <p className="truncate text-lg font-semibold">{space.name}</p>
          <SettingsSheet
            userId={user.id}
            email={user.email}
            space={space}
            spaces={spaces}
            members={members}
            theme={theme}
          />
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
