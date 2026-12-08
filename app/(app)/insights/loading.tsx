import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like the Insights screen. */
export default async function InsightsLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-3"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="mx-auto h-6 w-36 animate-pulse rounded bg-muted" />
      <div className="h-7 w-4/5 animate-pulse rounded bg-muted" />
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="h-10 w-40 animate-pulse rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="flex flex-col gap-4">
        {[100, 70, 45, 25].map((w) => (
          <div key={w} className="flex flex-col gap-1.5">
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-2 animate-pulse rounded-r bg-muted" style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
    </main>
  );
}
