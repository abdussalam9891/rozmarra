import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like the Add screen, so nothing jumps when it loads. */
export default async function AddLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-2 px-5 pt-2"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="flex h-[162px] flex-col justify-between rounded-[20px] bg-surface p-4">
        <div className="h-5 w-44 animate-pulse rounded-full bg-sunk" />
        <div className="h-10 w-28 animate-pulse self-end rounded-full bg-sunk" />
      </div>
      <div className="flex flex-wrap gap-x-2 gap-y-3 py-1.5">
        {["w-36", "w-36", "w-28"].map((width, i) => (
          <div key={i} className={`h-9 animate-pulse rounded-full bg-sunk ${width}`} />
        ))}
      </div>
    </main>
  );
}
