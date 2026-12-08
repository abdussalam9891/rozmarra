import { redirect } from "next/navigation";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { SettingsSheet } from "@/components/settings/settings-sheet";
import { getMySpaces, getSessionUser, getSpaceMembers, pickCurrentSpace } from "@/lib/spaces";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const spaces = await getMySpaces(user.id);
  const space = await pickCurrentSpace(spaces);
  if (!space) redirect("/welcome");

  const members = await getSpaceMembers(space.id);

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
          />
        </div>
      </header>

      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))]">
        {children}
      </div>

      <BottomNav />
    </div>
  );
}
