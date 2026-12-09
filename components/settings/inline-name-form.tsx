"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/actions/spaces";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  label: string;
  /** Form field name the action reads. */
  name: string;
  spaceId: string;
  initialValue: string;
  maxLength: number;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
};

/** One text field + Save, used for "Ghar ka naam" and "Mera naam". */
export function InlineNameForm({ id, label, name, spaceId, initialValue, maxLength, action }: Props) {
  const [value, setValue] = useState(initialValue);
  const t = useT();

  const [, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result?.error) toast.error(result.error);
      else if (result?.ok) toast.success(t.common.saved);
      return result ?? prev;
    },
    {},
  );

  const unchanged = value.trim() === initialValue.trim();

  return (
    <form action={formAction} className="flex flex-col gap-1.5 px-4 py-3">
      <input type="hidden" name="space_id" value={spaceId} />
      <Label htmlFor={id} className="text-[13px] font-normal text-ink-2">
        {label}
      </Label>
      <div className="flex gap-2">
        <Input
          id={id}
          name={name}
          required
          maxLength={maxLength}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-12 flex-1 rounded-[14px] border-transparent bg-sunk px-3.5 text-base font-medium focus-visible:border-transparent focus-visible:bg-surface"
        />
        <button
          type="submit"
          disabled={pending || unchanged}
          className={cn(
            "h-12 min-w-20 rounded-full px-5 text-[15px] font-semibold outline-none transition-colors duration-[var(--dur-state)] focus-visible:ring-2 focus-visible:ring-ring",
            pending || unchanged ? "bg-sunk text-ink-3" : "bg-ink text-paper",
          )}
        >
          {pending ? "…" : t.common.save}
        </button>
      </div>
    </form>
  );
}
