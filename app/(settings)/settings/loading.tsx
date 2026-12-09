import { ArrowLeft } from "lucide-react";
import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like Settings, so the gear tap shows the new screen at once. */
export default async function SettingsLoading() {
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col bg-muted" aria-busy="true" aria-label={t.common.loading}>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-muted/95 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-1 px-4">
          <span className="-ml-2 flex size-12 items-center justify-center">
            <ArrowLeft className="size-6" aria-hidden />
          </span>
          <h1 className="text-xl font-bold">{t.settings.title}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-4">
        <div className="flex items-center gap-3 px-1">
          <div className="size-12 animate-pulse rounded-full bg-background" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-5 w-32 animate-pulse rounded bg-background" />
            <div className="h-4 w-48 animate-pulse rounded bg-background" />
          </div>
        </div>
        {[2, 3, 2].map((rows, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="h-3 w-20 animate-pulse rounded bg-background" />
            <div className="flex flex-col divide-y divide-border/70 rounded-xl border bg-background">
              {Array.from({ length: rows }, (_, r) => (
                <div key={r} className="flex h-14 items-center gap-3 px-4">
                  <div className="size-6 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-2/5 animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
