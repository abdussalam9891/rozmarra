import { EmptyState } from "@/components/empty-state";
import { getT } from "@/lib/i18n/server";

export default async function BillNotFound() {
  const t = await getT();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <EmptyState line={t.add.notFound} href="/history" action={t.add.seeHistory} />
    </main>
  );
}
