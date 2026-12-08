import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddBillForm } from "@/components/add/add-bill-form";
import { getAddScreenData } from "@/lib/add-data";
import { getCurrentContext } from "@/lib/spaces";

export const metadata: Metadata = { title: "Add · Rozmarra" };

export default async function AddPage() {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  if (!ctx.space) redirect("/welcome");

  const data = await getAddScreenData(ctx.space.id);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <h1 className="sr-only">Kharcha add karo</h1>
      {/* key: switching space starts a fresh draft */}
      <AddBillForm key={ctx.space.id} data={data} spaceId={ctx.space.id} />
    </main>
  );
}
