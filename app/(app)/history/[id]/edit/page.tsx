import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AddBillForm } from "@/components/add/add-bill-form";
import { getAddScreenData } from "@/lib/add-data";
import { safeNext } from "@/lib/auth/safe-next";
import { getBill } from "@/lib/bill-data";
import { billToDraft } from "@/lib/bill-draft";
import { todayIST, yesterdayIST } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext } from "@/lib/spaces";
import { spaceIdSchema } from "@/lib/validation/spaces";

export const metadata: Metadata = { title: "Edit · Rozmarra" };

export default async function EditBillPage({
  params,
  searchParams,
}: PageProps<"/history/[id]/edit">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const back = safeNext(typeof query.back === "string" ? query.back : null, "/history");

  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");
  if (!spaceIdSchema.safeParse(id).success) notFound();

  const [bill, data, t] = await Promise.all([
    getBill(ctx.space.id, id),
    getAddScreenData(ctx.space.id),
    getT(),
  ]);
  if (!bill) notFound();

  // Mirrors the RLS rule, so nobody lands on a form whose save would be refused.
  const canEdit = bill.added_by === ctx.user.id || ctx.space.role === "owner";
  if (!canEdit) redirect(back);

  const initial = billToDraft(bill, todayIST(), yesterdayIST());

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <div className="flex items-center gap-1 px-2 pt-2">
        <Link
          href={back}
          className="inline-flex h-12 items-center gap-2 rounded-lg px-2 text-base text-muted-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden />
          {t.common.back}
        </Link>
        <h1 className="text-lg font-semibold">{t.add.editTitle}</h1>
      </div>
      <AddBillForm
        key={bill.id}
        data={data}
        spaceId={ctx.space.id}
        initial={initial}
        doneHref={back}
        focusAmount={query.focus === "amount"}
      />
    </main>
  );
}
