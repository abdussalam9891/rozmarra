"use client";

import { useActionState, useState } from "react";
import { Home, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSpaceAction, joinSpaceAction, type ActionState } from "@/lib/actions/spaces";

const initial: ActionState = {};

type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** Shows the action's error as a toast. On success the action redirects to /add. */
function withErrorToast(action: FormAction): FormAction {
  return async (prev, formData) => {
    const result = await action(prev, formData);
    if (result?.error) toast.error(result.error);
    return result ?? prev;
  };
}

const createSpace = withErrorToast(createSpaceAction);
const joinSpace = withErrorToast(joinSpaceAction);

export function WelcomeForms({ defaultName }: { defaultName: string }) {
  // Shared between both forms so the user types it once.
  const [displayName, setDisplayName] = useState(defaultName);
  // Controlled: React resets uncontrolled fields after every form action,
  // which would wipe a mistyped code.
  const [spaceName, setSpaceName] = useState("");
  const [code, setCode] = useState("");
  const [, createAction, creating] = useActionState(createSpace, initial);
  const [, joinAction, joining] = useActionState(joinSpace, initial);
  const busy = creating || joining;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="display_name" className="text-base">
          Aapka naam
        </Label>
        <Input
          id="display_name"
          autoComplete="name"
          maxLength={40}
          placeholder="Jaise: Ammi, Abbu, Salam"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="h-12 text-base"
        />
        <p className="text-sm text-muted-foreground">Ghar wale aapko is naam se dekhenge.</p>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Home className="size-5 text-primary" aria-hidden />
          Naya ghar banao
        </h2>
        <form action={createAction} className="flex flex-col gap-3">
          <input type="hidden" name="display_name" value={displayName} />
          <Label htmlFor="space_name" className="text-base">
            Ghar ka naam
          </Label>
          <Input
            id="space_name"
            name="name"
            required
            maxLength={60}
            placeholder="Jaise: Salam Family"
            value={spaceName}
            onChange={(e) => setSpaceName(e.target.value)}
            className="h-12 text-base"
          />
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl text-base">
            {creating ? "Bana rahe hain…" : "Ghar banao"}
          </Button>
        </form>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <KeyRound className="size-5 text-primary" aria-hidden />
          Invite code daalo
        </h2>
        <form action={joinAction} className="flex flex-col gap-3">
          <input type="hidden" name="display_name" value={displayName} />
          <Label htmlFor="invite_code" className="text-base">
            6 letter ka code (ghar wale se lo)
          </Label>
          <Input
            id="invite_code"
            name="code"
            required
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={9}
            placeholder="AB3K9Z"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="h-14 text-center font-mono text-2xl tracking-[0.3em] uppercase"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={busy}
            className="h-12 w-full rounded-xl text-base"
          >
            {joining ? "Join kar rahe hain…" : "Ghar join karo"}
          </Button>
        </form>
      </section>
    </div>
  );
}
