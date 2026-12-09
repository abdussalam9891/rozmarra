import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like the History feed. */
export default async function HistoryLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 pt-1"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="h-12 w-56 animate-pulse rounded-full bg-sunk" />
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-32 animate-pulse rounded-full bg-sunk" />
          <div className="h-3 w-20 animate-pulse rounded-full bg-sunk" />
        </div>
        <div className="h-7 w-28 animate-pulse rounded-full bg-sunk" />
      </div>
      <div className="flex gap-1.5 py-1.5">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-9 w-20 shrink-0 animate-pulse rounded-full bg-sunk" />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, d) => (
        <div key={d} className="flex flex-col gap-2">
          <div className="h-3 w-28 animate-pulse rounded-full bg-sunk" />
          <div className="flex flex-col rounded-[18px] bg-surface">
            {Array.from({ length: 3 }, (_, r) => (
              <div key={r} className="flex min-h-16 items-center gap-3 px-3.5">
                <div className="size-10 animate-pulse rounded-full bg-sunk" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <div className="h-3.5 w-3/5 animate-pulse rounded-full bg-sunk" />
                  <div className="h-3 w-1/3 animate-pulse rounded-full bg-sunk" />
                </div>
                <div className="h-3.5 w-14 animate-pulse rounded-full bg-sunk" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </main>
  );
}
