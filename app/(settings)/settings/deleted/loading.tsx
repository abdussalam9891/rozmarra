import { ArrowLeft } from "lucide-react";
import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like Recently deleted: intro line and a card of rows. */
export default async function RecentlyDeletedLoading() {
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label={t.common.loading}>
      <header className="sticky top-0 z-30 bg-background/90 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 w-full max-w-md items-center gap-2 px-5">
          <span className="-ml-1 flex size-12 items-center justify-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-sunk">
              <ArrowLeft className="size-5" aria-hidden />
            </span>
          </span>
          <h1 className="rz-title truncate text-[28px]">{t.deleted.title}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col gap-3 px-5 pt-3">
        <div className="flex flex-col gap-2 px-1">
          <div className="h-3 w-full animate-pulse rounded-full bg-sunk" />
          <div className="h-3 w-3/5 animate-pulse rounded-full bg-sunk" />
        </div>
        <div className="flex flex-col divide-y divide-line rounded-[18px] bg-surface">
          {Array.from({ length: 4 }, (_, r) => (
            <div key={r} className="flex h-[76px] items-center gap-3 px-3.5">
              <div className="size-10 animate-pulse rounded-full bg-sunk" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-sunk" />
                <div className="h-3 w-3/5 animate-pulse rounded-full bg-sunk" />
              </div>
              <div className="h-12 w-24 animate-pulse rounded-full bg-sunk" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
