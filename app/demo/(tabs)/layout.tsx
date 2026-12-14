import { cookies } from "next/headers";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { AppShell } from "@/components/app-shell/app-shell";
import { DemoBanner } from "@/components/demo/demo-banner";
import { DemoSettingsButton } from "@/components/demo/demo-settings-button";
import { DEMO_BANNER_COOKIE } from "@/lib/demo/banner";
import { DEMO_SPACE_NAME } from "@/lib/demo/generate";
import { getT } from "@/lib/i18n/server";

/** The demo's three tabs, in the app's shell. Settings (/demo/settings) has its own top bar. */
export default async function DemoTabsLayout({ children }: { children: React.ReactNode }) {
  const [t, jar] = await Promise.all([getT(), cookies()]);
  const bannerClosed = jar.get(DEMO_BANNER_COOKIE)?.value === "0";

  return (
    <AppShell
      name={DEMO_SPACE_NAME}
      action={
        <div className="flex shrink-0 items-center gap-1.5">
          <DemoSettingsButton />
          <Link
            href="/login"
            className="group -mr-1 inline-flex h-12 shrink-0 items-center rounded-full px-1 text-base font-semibold text-paper outline-none"
          >
            <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink pr-4 pl-3.5 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background">
              <LogIn className="size-[18px]" aria-hidden />
              {/* Under 340px the short word, so the home's name still shows in full. */}
              <span className="max-[339px]:hidden">{t.login.login}</span>
              <span className="hidden max-[339px]:inline">{t.login.loginShort}</span>
            </span>
          </Link>
        </div>
      }
      banner={bannerClosed ? undefined : <DemoBanner />}
    >
      {children}
    </AppShell>
  );
}
