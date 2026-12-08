import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddBillForm } from "@/components/add/add-bill-form";
import { getAddScreenData } from "@/lib/add-data";
import { getT } from "@/lib/i18n/server";
import { getCurrentContext } from "@/lib/spaces";

export const metadata: Metadata = { title: "Add · Rozmarra" };

export default async function AddPage() {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const [data, t] = await Promise.all([getAddScreenData(ctx.space.id), getT()]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">{t.add.amountLabel}</h1>
      {/* key: switching space starts a fresh draft */}
      <AddBillForm key={ctx.space.id} data={data} spaceId={ctx.space.id} />
    </main>
  );
}
