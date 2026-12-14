"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, DoorOpen, House, Plus, ShieldCheck, UserPlus } from "lucide-react";
import { notify } from "@/lib/notify";
import { useT } from "@/components/i18n/i18n-provider";
import {
  leaveSpaceAction,
  removeMemberAction,
  renameSpaceAction,
  switchSpaceAction,
  updateDisplayNameAction,
} from "@/lib/actions/spaces";
import { setBudgetAction } from "@/lib/actions/budget";
import type { BudgetData } from "@/lib/budget";
import type { MonthKey } from "@/lib/dates";
import type { Theme } from "@/lib/prefs";
import type { RecurringBill, RecurringCategory } from "@/lib/recurring-data";
import type { MySpace, SpaceMember } from "@/lib/spaces";
import { BudgetAlertsToggle } from "@/components/budget/budget-alerts-toggle";
import { BudgetSettings } from "@/components/budget/budget-settings";
import { RecurringSettings } from "@/components/recurring/recurring-settings";
import { ReminderToggle } from "@/components/reminders/reminder-toggle";
import { cn } from "@/lib/utils";
import { PrivacyLink } from "@/components/privacy/privacy-link";
import { DeleteAccount } from "./delete-account";
import { LogoutButton } from "./logout-button";
import { DisplayPrefs } from "./display-prefs";
import { ConfirmAction } from "./confirm-action";
import { DeletedLink } from "./deleted-link";
import { ExportCsvLink } from "./export-csv-link";
import { InlineNameForm } from "./inline-name-form";
import { InviteCard } from "./invite-card";
import { ThemePicker } from "./theme-picker";
import { Avatar, IconBadge, RowChevron, SectionLabel, SettingsCard, rowClass } from "./settings-ui";

type Props = {
  userId: string;
  email: string | null;
  space: MySpace;
  spaces: MySpace[];
  members: SpaceMember[];
  /** Month to export: the one the user was looking at before opening Settings. */
  exportMonth: MonthKey;
  recurring: RecurringBill[];
  recurringCategories: RecurringCategory[];
  /** This phone's theme, as its cookie has it. */
  theme: Theme;
  /** This month's budget; null when it couldn't be read (the section is left out). */
  budget: BudgetData | null;
  /** This person gets budget pushes in this home. */
  budgetAlerts: boolean;
};

/** Everything on the Settings page, as grouped cards. */
export function SettingsView({
  userId,
  email,
  space,
  spaces,
  members,
  exportMonth,
  recurring,
  recurringCategories,
  theme,
  budget,
  budgetAlerts,
}: Props) {
  const isOwner = space.role === "owner";
  const t = useT();
  // Alone in this space: keep the invite code tucked away until asked for.
  const alone = members.length <= 1;
  const [showInvite, setShowInvite] = useState(false);
  const [removing, setRemoving] = useState<SpaceMember | null>(null);

  return (
    // key: reset form state when the current space changes
    <div key={space.id} className="rz-enter flex flex-col gap-8">
      {/* Who's signed in */}
      <div className="flex items-center gap-3.5 px-1">
        <Avatar name={space.displayName || email || "?"} size="lg" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-[17px] font-semibold">{space.displayName}</p>
          {email && <p className="truncate text-sm text-ink-2">{t.settings.login(email)}</p>}
        </div>
      </div>

      {alone ? (
        <div className="flex flex-col gap-3">
          <SettingsCard>
            <button
              type="button"
              aria-expanded={showInvite}
              onClick={() => setShowInvite((v) => !v)}
              className={rowClass}
            >
              <IconBadge>
                <UserPlus className="size-5" aria-hidden />
              </IconBadge>
              <span className="flex-1">{t.settings.addSomeone}</span>
              <span className={cn("transition-transform duration-[var(--dur-state)]", showInvite && "rotate-90")}>
                <RowChevron />
              </span>
            </button>
          </SettingsCard>
          {showInvite && <InviteCard spaceName={space.name} code={space.inviteCode} spaceId={space.id} isOwner={isOwner} />}
        </div>
      ) : (
        <InviteCard spaceName={space.name} code={space.inviteCode} spaceId={space.id} isOwner={isOwner} />
      )}

      {/* Home: name and members */}
      <section>
        <SectionLabel>{t.settings.sectionHome}</SectionLabel>
        <SettingsCard>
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
            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2">
              <p className="text-base">{t.settings.homeName}</p>
              <p className="truncate text-base text-ink-2">{space.name}</p>
            </div>
          )}

          <div>
            <p className="px-4 pt-3.5 pb-1 text-sm text-ink-2">
              {t.settings.members(members.length)}
            </p>
            <ul>
              {members.map((m) => (
                <li key={m.userId} className="group/row flex min-h-[52px] items-center gap-3 pl-4">
                  <Avatar name={m.displayName} />
                  {/* Hairline starts after the avatar, not above the first row. */}
                  <span className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 border-t border-line pr-4 group-first/row:border-t-0">
                    <span className="min-w-0 flex-1 truncate text-base">
                      {m.displayName}
                      {m.userId === userId && <span className="text-ink-2"> {t.common.you}</span>}
                    </span>
                    {m.role === "owner" && (
                      <span className="shrink-0 text-sm text-ink-2">{t.common.owner}</span>
                    )}
                    {isOwner && m.userId !== userId && (
                      <button
                        type="button"
                        onClick={() => setRemoving(m)}
                        className="-mr-2 flex min-h-12 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-danger outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-sunk/60"
                      >
                        {t.settings.remove}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {removing && (
            <ConfirmAction
              key={removing.userId}
              warning={t.settings.removeConfirm(removing.displayName)}
              onConfirm={async () => {
                const res = await removeMemberAction(space.id, removing.userId);
                if (!res.ok) return res.error;
                notify.success(t.settings.removed(removing.displayName));
                setRemoving(null);
              }}
              defaultOpen
              onCancel={() => setRemoving(null)}
              trigger={() => null}
            />
          )}
        </SettingsCard>
      </section>

      {budget && <BudgetSettings data={budget} canEdit={isOwner} save={setBudgetAction} />}

      <RecurringSettings rules={recurring} categories={recurringCategories} />

      {/* You */}
      <section>
        <SectionLabel>{t.settings.sectionYou}</SectionLabel>
        <SettingsCard>
          <InlineNameForm
            id="my_display_name"
            label={t.settings.myName}
            name="display_name"
            spaceId={space.id}
            initialValue={space.displayName}
            maxLength={40}
            action={updateDisplayNameAction}
          />
          <ReminderToggle
            whenOn={budget?.amountPaise != null && <BudgetAlertsToggle key={space.id} initialOn={budgetAlerts} />}
          />
        </SettingsCard>
      </section>

      {spaces.length > 1 && (
        <section>
          <SectionLabel>{t.settings.switchHome}</SectionLabel>
          <SettingsCard>
            {spaces.map((s) => {
              const current = s.id === space.id;
              return (
                <form key={s.id} action={switchSpaceAction}>
                  <input type="hidden" name="space_id" value={s.id} />
                  <button
                    type="submit"
                    aria-pressed={current}
                    disabled={current}
                    className={cn(rowClass, "disabled:active:bg-transparent")}
                  >
                    <IconBadge>
                      <House className="size-5" aria-hidden />
                    </IconBadge>
                    <span className={cn("flex-1 truncate", current && "font-semibold")}>{s.name}</span>
                    {current && <Check className="size-5 text-brand-ink" aria-hidden />}
                  </button>
                </form>
              );
            })}
          </SettingsCard>
        </section>
      )}

      {/* Language */}
      <section>
        <SectionLabel>{t.settings.language}</SectionLabel>
        <SettingsCard>
          <DisplayPrefs />
        </SettingsCard>
      </section>

      {/* Theme */}
      <section>
        <SectionLabel>{t.settings.theme}</SectionLabel>
        <SettingsCard>
          <ThemePicker saved={theme} />
        </SettingsCard>
      </section>

      {/* Export, new home */}
      <section>
        <SectionLabel>{t.settings.sectionMore}</SectionLabel>
        <SettingsCard>
          <ExportCsvLink month={exportMonth} />
          <ExportCsvLink month="all" />
          <DeletedLink />
          <Link href="/welcome" className={rowClass}>
            <IconBadge>
              <Plus className="size-5" aria-hidden />
            </IconBadge>
            <span className="flex-1">{t.settings.newHome}</span>
            <RowChevron />
          </Link>
          <PrivacyLink className={rowClass}>
            <IconBadge>
              <ShieldCheck className="size-5" aria-hidden />
            </IconBadge>
            <span className="flex-1">{t.privacy.title}</span>
            <RowChevron />
          </PrivacyLink>
        </SettingsCard>
      </section>

      <section>
        <SectionLabel>{t.settings.sectionDanger}</SectionLabel>
        <SettingsCard>
          <ConfirmAction
            warning={alone ? t.settings.leaveConfirmAlone : t.settings.leaveConfirmShared}
            onConfirm={async () => {
              const res = await leaveSpaceAction(space.id);
              if (!res.ok) return res.error;
            }}
            trigger={(open) => (
              <button type="button" onClick={open} className={rowClass}>
                <IconBadge>
                  <DoorOpen className="size-5" aria-hidden />
                </IconBadge>
                <span className="flex-1">{t.settings.leave}</span>
              </button>
            )}
          />
        </SettingsCard>
      </section>

      <SettingsCard>
        <LogoutButton />
      </SettingsCard>

      <DeleteAccount userId={userId} />
    </div>
  );
}

