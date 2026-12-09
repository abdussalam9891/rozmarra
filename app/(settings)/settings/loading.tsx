import { ArrowLeft } from "lucide-react";
import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like Settings, so the gear tap shows the new screen at once. */
export default async function SettingsLoading() {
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
          <h1 className="font-display text-[28px]">{t.settings.title}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 pt-3">
        <div className="flex items-center gap-3.5 px-1">
          <div className="size-14 animate-pulse rounded-full bg-sunk" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-32 animate-pulse rounded-full bg-sunk" />
            <div className="h-3 w-48 animate-pulse rounded-full bg-sunk" />
          </div>
        </div>
        {[2, 3, 2].map((rows, i) => (
          <div key={i} className="flex flex-col gap-2.5">
            <div className="h-3 w-20 animate-pulse rounded-full bg-sunk" />
            <div className="flex flex-col divide-y divide-line rounded-[18px] bg-surface">
              {Array.from({ length: rows }, (_, r) => (
                <div key={r} className="flex h-[52px] items-center gap-3 px-4">
                  <div className="size-8 animate-pulse rounded-full bg-sunk" />
                  <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-sunk" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
