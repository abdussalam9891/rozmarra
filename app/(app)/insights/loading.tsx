import { getT } from "@/lib/i18n/server";

const bone = "animate-pulse rounded bg-muted";

/** Skeleton shaped like the Insights screen: hero card, highlight, list card. */
export default async function InsightsLoading() {
  const t = await getT();
  return (
    <main className="flex w-full flex-1 flex-col bg-muted" aria-busy="true" aria-label={t.common.loading}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-3 pb-6">
        <div className="mx-auto h-6 w-36 animate-pulse rounded bg-background" />
        <div className="flex flex-col gap-3 rounded-xl bg-background p-5">
          <div className={`h-4 w-28 ${bone}`} />
          <div className={`h-12 w-44 ${bone}`} />
          <div className={`mt-3 h-2 w-full ${bone}`} />
          <div className="grid grid-cols-2 gap-4">
            <div className={`h-12 ${bone}`} />
            <div className={`h-12 ${bone}`} />
          </div>
        </div>
        <div className="h-24 animate-pulse rounded-xl bg-background" />
        <div className="flex flex-col gap-5 rounded-xl bg-background p-4">
          {[100, 70, 45, 25].map((w) => (
            <div key={w} className="flex items-center gap-3">
              <div className={`size-10 shrink-0 rounded-xl ${bone}`} />
              <div className="flex flex-1 flex-col gap-2">
                <div className={`h-4 w-1/2 ${bone}`} />
                <div className={`h-2 ${bone}`} style={{ width: `${w}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
