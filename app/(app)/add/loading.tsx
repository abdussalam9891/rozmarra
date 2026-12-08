import { getT } from "@/lib/i18n/server";

/** Skeleton shaped like the Add screen, so nothing jumps when it loads. */
export default async function AddLoading() {
  const t = await getT();
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-4"
      aria-busy="true"
      aria-label={t.common.loading}
    >
      <div className="flex flex-col gap-2">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="h-16 w-full animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-full bg-muted" />
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-12 w-20 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <div className="h-12 w-full animate-pulse rounded-xl bg-muted" />
      <div className="mt-auto mb-3 h-14 w-full animate-pulse rounded-xl bg-muted" />
    </main>
  );
}
