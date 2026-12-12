import { getT } from "@/lib/i18n/server";

const bone = "animate-pulse rounded-full bg-sunk";

/** Skeleton shaped like the Insights screen: "‹ month ›", total, story, top categories, "More detail". */
export default async function InsightsLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 pt-1 pb-6"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="flex items-center justify-between">
        <div className={`h-8 w-44 ${bone}`} />
        <div className={`size-10 ${bone}`} />
      </div>
      <div className="flex flex-col gap-3">
        <div className={`h-14 w-48 ${bone}`} />
        <div className={`h-4 w-52 ${bone}`} />
        <div className={`mt-4 h-4 w-3/4 ${bone}`} />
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
      <div className="h-14 rounded-[18px] bg-surface" />
    </main>
  );
}
