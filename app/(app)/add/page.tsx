import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddBillForm } from "@/components/add/add-bill-form";
import { getAddScreenData, getTodayTotalPaise, hasAnyBill } from "@/lib/add-data";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext, getSpaceMembers } from "@/lib/spaces";

export const metadata: Metadata = { title: "Add · Rozmarra" };

export default async function AddPage() {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const [data, t, todayPaise, anyBill] = await Promise.all([
    getAddScreenData(ctx.space.id),
    getT(),
    getTodayTotalPaise(ctx.space.id),
    hasAnyBill(ctx.space.id),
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
      <h1 className="sr-only">{t.add.amountLabel}</h1>
      {/* key: switching space starts a fresh draft */}
      <AddBillForm
        key={ctx.space.id}
        data={data}
        spaceId={ctx.space.id}
        todayPaise={todayPaise}
        firstRun={!anyBill}
        family={family}
      />
    </main>
  );
}
