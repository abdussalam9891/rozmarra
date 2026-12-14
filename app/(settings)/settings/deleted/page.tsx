import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton } from "@/components/settings/back-button";
import { DeletedList } from "@/components/settings/deleted-list";
import { todayIST } from "@/lib/dates";
import { OPENED_DELETED_KEY } from "@/lib/deleted-bills";
import { getDeletedBills } from "@/lib/deleted-data";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getT()).deleted.title} · Rozmarra` };
}

/** Settings → Recently deleted: the last 30 days of deleted bills, with "Wapas laao". */
export default async function RecentlyDeletedPage() {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const [bills, members, t] = await Promise.all([
    getDeletedBills(ctx.space.id),
    getSpaceMembers(ctx.space.id),
    getT(),
  ]);
  const now = new Date();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-md items-center gap-2 px-5">
          <BackButton fallback="/settings" openedKey={OPENED_DELETED_KEY} />
          <h1 className="rz-title truncate text-[28px]">{t.deleted.title}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <DeletedList
          // key: a fresh list after a restore elsewhere revalidates this page
          key={bills.map((b) => b.id).join()}
          bills={bills}
          today={todayIST(now)}
          nowMs={now.getTime()}
          family={members.length > 1}
        />
      </main>
    </div>
  );
}
