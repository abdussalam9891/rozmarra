import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddBillForm } from "@/components/add/add-bill-form";
import { AddBudget } from "@/components/budget/add-budget";
import { getAddScreenData, getTodayEntries, getTodayTotalPaise, hasAnyBill } from "@/lib/add-data";
import { getBudget } from "@/lib/budget-data";
import { currentMonthIST } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";

export const metadata: Metadata = { title: "Add · Rozmarra" };

export default async function AddPage() {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const [data, t, todayPaise, todayEntries, anyBill, budget] = await Promise.all([
    getAddScreenData(ctx.space.id),
    getT(),
    getTodayTotalPaise(ctx.space.id),
    getTodayEntries(ctx.space.id),
    hasAnyBill(ctx.space.id),
    getBudget(ctx.space.id, currentMonthIST()),
  ]);

  // Only for a brand-new home, so the usual Add load stays at the queries above.
  const family = anyBill
    ? undefined
    : {
        memberCount: (await getSpaceMembers(ctx.space.id)).length,
        spaceName: ctx.space.name,
        inviteCode: ctx.space.inviteCode,
      };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.add.quickLabel}</h1>
      <AddBudget key={`budget-${ctx.space.id}`} spaceId={ctx.space.id} data={budget} />
      {/* key: switching space starts a fresh draft */}
      <AddBillForm
        key={ctx.space.id}
        data={data}
        spaceId={ctx.space.id}
        todayPaise={todayPaise}
        todayEntries={todayEntries}
        firstRun={!anyBill}
        family={family}
      />
    </main>
  );
}
