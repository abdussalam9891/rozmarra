import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like the Add screen, so nothing jumps when it loads. */
export default async function AddLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-7 px-5 pt-2"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="flex flex-col gap-1.5">
        <div className="h-5 w-44 animate-pulse rounded-full bg-sunk" />
        <div className="h-[72px] w-32 animate-pulse rounded-[18px] bg-sunk" />
      </div>
      <div className="flex flex-col gap-3">
        <div className="h-3 w-28 animate-pulse rounded-full bg-sunk" />
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-[18px] bg-surface" />
          ))}
        </div>
      </div>
      <div className="flex gap-1.5">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-9 w-20 animate-pulse rounded-full bg-sunk" />
        ))}
      </div>
      <div className="h-[52px] w-full animate-pulse rounded-[18px] bg-surface" />
      <div className="mt-auto mb-3 h-14 w-full animate-pulse rounded-full bg-sunk" />
    </main>
  );
}
