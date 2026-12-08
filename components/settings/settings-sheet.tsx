"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { LogOut, Plus, Settings } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  renameSpaceAction,
  signOutAction,
  switchSpaceAction,
  updateDisplayNameAction,
} from "@/lib/actions/spaces";
import type { Theme } from "@/lib/prefs";
import type { MySpace, SpaceMember } from "@/lib/spaces";
import { cn } from "@/lib/utils";
import { clearOfflinePages } from "@/components/pwa/clear-offline-data";
import { ExportCsvLink } from "./export-csv-link";
import { InlineNameForm } from "./inline-name-form";
import { InviteCard } from "./invite-card";
import { DisplayPrefs } from "./display-prefs";

type Props = {
  userId: string;
  email: string | null;
  space: MySpace;
  spaces: MySpace[];
  members: SpaceMember[];
  theme: Theme;
};

export function SettingsSheet({ userId, email, space, spaces, members, theme }: Props) {
  const [open, setOpen] = useState(false);
  const isOwner = space.role === "owner";
  const t = useT();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button variant="ghost" className="h-12 gap-1.5 px-3 text-sm">
            <Settings className="size-5" />
            {t.settings.open}
          </Button>
        }
      />
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="pb-0">
          <SheetTitle className="text-xl">{t.settings.title}</SheetTitle>
          {email && <SheetDescription className="break-all">{t.settings.login(email)}</SheetDescription>}
        </SheetHeader>

        {/* key: reset form state when the current space changes */}
        <div key={space.id} className="flex flex-col gap-6 px-4">
          <InviteCard spaceName={space.name} code={space.inviteCode} />

          {isOwner ? (
            <InlineNameForm
              id="space_name"
              label={t.settings.homeName}
              name="name"
              spaceId={space.id}
              initialValue={space.name}
              maxLength={60}
              action={renameSpaceAction}
            />
          ) : (
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted-foreground">{t.settings.homeName}</p>
              <p className="text-base font-medium">{space.name}</p>
            </div>
          )}

          <InlineNameForm
            id="my_display_name"
            label={t.settings.myName}
            name="display_name"
            spaceId={space.id}
            initialValue={space.displayName}
            maxLength={40}
            action={updateDisplayNameAction}
          />

          <section className="flex flex-col gap-2">
            <h3 className="text-sm text-muted-foreground">{t.settings.members(members.length)}</h3>
            <ul className="divide-y rounded-xl border">
              {members.map((m) => (
                <li key={m.userId} className="flex min-h-12 items-center justify-between gap-2 px-3 py-2">
                  <span className="truncate text-base">
                    {m.displayName}
                    {m.userId === userId && <span className="text-muted-foreground"> {t.common.you}</span>}
                  </span>
                  {m.role === "owner" && (
                    <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {t.common.owner}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {spaces.length > 1 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm text-muted-foreground">{t.settings.switchHome}</h3>
              <div className="flex flex-wrap gap-2">
                {spaces.map((s) => (
                  <form key={s.id} action={switchSpaceAction}>
                    <input type="hidden" name="space_id" value={s.id} />
                    <Button
                      type="submit"
                      variant="outline"
                      aria-pressed={s.id === space.id}
                      disabled={s.id === space.id}
                      className={cn(
                        "h-12 rounded-full px-4 text-base",
                        s.id === space.id &&
                          "border-primary bg-primary/10 text-primary disabled:opacity-100",
                      )}
                    >
                      {s.name}
                    </Button>
                  </form>
                ))}
              </div>
            </section>
          )}

          <DisplayPrefs initialTheme={theme} />

          <Suspense>
            <ExportCsvLink />
          </Suspense>

          <Link
            href="/welcome"
            onClick={() => setOpen(false)}
            className="inline-flex h-12 items-center gap-2 rounded-lg px-1 text-base text-primary hover:underline"
          >
            <Plus className="size-5" />
            {t.settings.newHome}
          </Link>

          <form action={signOutAction} onSubmit={() => void clearOfflinePages()}>
            <Button
              type="submit"
              variant="destructive"
              className="h-12 w-full gap-2 rounded-xl text-base"
            >
              <LogOut className="size-5" />
              {t.settings.logout}
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
