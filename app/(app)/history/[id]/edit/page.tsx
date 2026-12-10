import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EditBillScreen } from "@/components/history/edit-bill-screen";
import { getAddScreenData } from "@/lib/add-data";
import { safeNext } from "@/lib/auth/safe-next";
import { getBill } from "@/lib/bill-data";
import { todayIST } from "@/lib/dates";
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

  return (
    <EditBillScreen
      t={t}
      bill={bill}
      data={data}
      spaceId={ctx.space.id}
      back={back}
      today={todayIST()}
      focusAmount={query.focus === "amount"}
    />
  );
}
