"use client";

import { useActionState, useState } from "react";
import { ChevronDown, Home, KeyRound, User } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/components/i18n/i18n-provider";
import { createSpaceAction, joinSpaceAction, type ActionState } from "@/lib/actions/spaces";
import { cn } from "@/lib/utils";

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
  const t = useT();
  // Shared between both forms so the user types it once.
  const [displayName, setDisplayName] = useState(defaultName);
  // Controlled: React resets uncontrolled fields after every form action,
  // which would wipe a mistyped code.
  const [spaceName, setSpaceName] = useState("");
  const [code, setCode] = useState("");
  const [, createAction, creating] = useActionState(createSpace, initial);
  const [, soloAction, startingSolo] = useActionState(createSpace, initial);
  const [, joinAction, joining] = useActionState(joinSpace, initial);
  const busy = creating || startingSolo || joining;
  // One choice open at a time; tapping a card opens its form.
  const [open, setOpen] = useState<Choice | null>(null);
  const toggle = (c: Choice) => setOpen((o) => (o === c ? null : c));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="display_name" className="text-[13px] font-normal text-ink-2">
          {t.welcome.yourName}
        </Label>
        <Input
          id="display_name"
          autoComplete="name"
          maxLength={40}
          placeholder={t.welcome.namePlaceholder}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className={well}
        />
        <p className="text-[13px] text-ink-2">{t.welcome.nameHint}</p>
      </div>

      <div className="flex flex-col gap-3">
        <ChoiceCard
          id="create"
          open={open === "create"}
          onToggle={() => toggle("create")}
          icon={<Home aria-hidden />}
          title={t.welcome.createTitle}
          hint={t.welcome.createHint}
        >
          <form action={createAction} className="flex flex-col gap-3">
            <input type="hidden" name="display_name" value={displayName} />
            <Label htmlFor="space_name" className="text-[13px] font-normal text-ink-2">
              {t.welcome.homeName}
            </Label>
            <Input
              id="space_name"
              name="name"
              required
              maxLength={60}
              placeholder={t.welcome.homePlaceholder}
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              className={cn(well, "bg-sunk")}
            />
            <button type="submit" disabled={busy} className={inkPill}>
              {creating ? t.welcome.creating : t.welcome.create}
            </button>
          </form>
        </ChoiceCard>

        {/* Living alone: a normal space with a ready name, one tap, no questions. */}
        <ChoiceCard
          id="solo"
          open={open === "solo"}
          onToggle={() => toggle("solo")}
          icon={<User aria-hidden />}
          title={t.welcome.soloTitle}
          hint={t.welcome.soloHint}
        >
          <form action={soloAction}>
            <input type="hidden" name="display_name" value={displayName} />
            <input type="hidden" name="name" value={t.welcome.soloSpaceName} />
            <button type="submit" disabled={busy} className={inkPill}>
              {startingSolo ? t.welcome.creating : t.welcome.soloStart}
            </button>
          </form>
        </ChoiceCard>

        <ChoiceCard
          id="join"
          open={open === "join"}
          onToggle={() => toggle("join")}
          icon={<KeyRound aria-hidden />}
          title={t.welcome.joinTitle}
          hint={t.welcome.joinHint}
        >
          <form action={joinAction} className="flex flex-col gap-3">
            <input type="hidden" name="display_name" value={displayName} />
            <Label htmlFor="invite_code" className="text-[13px] font-normal text-ink-2">
              {t.welcome.codeLabel}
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
              className="h-16 rounded-[14px] border-transparent bg-sunk text-center font-mono text-[28px] tracking-[0.3em] uppercase focus-visible:border-transparent"
            />
            <button type="submit" disabled={busy} className={inkPill}>
              {joining ? t.welcome.joining : t.welcome.join}
            </button>
          </form>
        </ChoiceCard>
      </div>
    </div>
  );
}

type Choice = "create" | "solo" | "join";

const well =
  "h-12 rounded-[14px] border-transparent bg-surface px-4 text-base focus-visible:border-transparent";
const inkPill =
  "flex h-12 w-full items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:bg-sunk disabled:text-ink-3";

/** A surface card: icon tile, title and one line; tapping it opens its form underneath. */
function ChoiceCard({
  id,
  open,
  onToggle,
  icon,
  title,
  hint,
  children,
}: {
  id: Choice;
  open: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[20px] bg-surface">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`choice-${id}`}
          className="flex min-h-[76px] w-full items-center gap-3.5 px-4 py-3 text-left outline-none focus-visible:bg-brand-soft"
        >
          <span
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-[var(--dur-state)] [&_svg]:size-5",
              open ? "bg-ink text-paper" : "bg-sunk text-ink",
            )}
          >
            {icon}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[17px] font-semibold">{title}</span>
            <span className="text-[13px] leading-snug text-ink-2">{hint}</span>
          </span>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 text-ink-3 transition-transform duration-[var(--dur-state)]",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </h2>
      {open && (
        <div id={`choice-${id}`} className="rz-enter px-4 pt-1 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}
