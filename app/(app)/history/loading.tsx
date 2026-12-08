import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like the History feed. */
export default async function HistoryLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pt-3"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="mx-auto h-6 w-36 animate-pulse rounded bg-muted" />
      <div className="flex gap-2 px-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-12 w-20 shrink-0 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, d) => (
        <div key={d} className="flex flex-col gap-2">
          <div className="mx-4 h-4 w-28 animate-pulse rounded bg-muted" />
          {Array.from({ length: 3 }, (_, r) => (
            <div key={r} className="flex items-center gap-3 px-4">
              <div className="size-8 animate-pulse rounded-full bg-muted" />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-4 w-14 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ))}
    </main>
  );
}
