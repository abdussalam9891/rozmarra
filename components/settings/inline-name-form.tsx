"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/actions/spaces";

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
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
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
          className="h-12 flex-1 rounded-xl border-transparent bg-muted/70 text-base font-medium focus-visible:bg-background"
        />
        <Button
          type="submit"
          variant={unchanged ? "ghost" : "default"}
          disabled={pending || unchanged}
          className="h-12 min-w-20 rounded-xl text-base font-semibold disabled:opacity-40"
        >
          {pending ? "…" : t.common.save}
        </Button>
      </div>
    </form>
  );
}
