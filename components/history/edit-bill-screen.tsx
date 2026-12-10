import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AddBillForm } from "@/components/add/add-bill-form";
import type { AddScreenData } from "@/lib/add-data";
import { billToDraft, type StoredBill } from "@/lib/bill-draft";
import { addDays, type ISODate } from "@/lib/dates";
import type { Dict } from "@/lib/i18n";

/** The Add form filled with a saved bill. Rendered by the app (server) and the demo (browser). */
export function EditBillScreen({
  t,
  bill,
  data,
  spaceId,
  back,
  today,
  focusAmount,
}: {
  t: Dict;
  bill: StoredBill;
  data: AddScreenData;
  spaceId: string;
  /** Where ← and a successful save go. */
  back: string;
  today: ISODate;
  /** Open with the cursor in the amount (from a "price later" tag). */
  focusAmount: boolean;
}) {
  const initial = billToDraft(bill, today, addDays(today, -1));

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
        spaceId={spaceId}
        initial={initial}
        doneHref={back}
        focusAmount={focusAmount}
      />
    </main>
  );
}
