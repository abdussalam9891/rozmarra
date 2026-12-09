import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function BillNotFound() {
  const t = await getT();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-4xl" aria-hidden>
        🧾
      </p>
      <p className="text-base">{t.add.notFound}</p>
      <Link
        href="/history"
        className="inline-flex h-12 items-center rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground"
      >
        {t.add.seeHistory}
      </Link>
    </main>
  );
}
