import { getT } from "@/lib/i18n/server";

const bone = "animate-pulse rounded-full bg-sunk";

/** Skeleton shaped like the Insights screen: switcher, hero, split card, list group. */
export default async function InsightsLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 pt-1 pb-6"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className={`h-12 w-56 ${bone}`} />
      <div className="flex flex-col gap-3">
        <div className={`h-3 w-24 ${bone}`} />
        <div className={`h-14 w-48 ${bone}`} />
        <div className={`h-4 w-3/4 ${bone}`} />
        <div className="mt-3 flex flex-col gap-4 rounded-[20px] bg-surface p-4">
          <div className={`h-2.5 w-full ${bone}`} />
          <div className="grid grid-cols-2 gap-3">
            <div className={`h-10 ${bone}`} />
            <div className={`h-10 ${bone}`} />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-5 rounded-[18px] bg-surface p-4">
        {[100, 70, 45, 25].map((w) => (
          <div key={w} className="flex items-center gap-3">
            <div className={`size-10 shrink-0 ${bone}`} />
            <div className="flex flex-1 flex-col gap-2">
              <div className={`h-3.5 w-1/2 ${bone}`} />
              <div className={`h-1.5 ${bone}`} style={{ width: `${w}%` }} />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
