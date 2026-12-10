import Link from "next/link";
import { LogIn } from "lucide-react";
import { AppShell } from "@/components/app-shell/app-shell";
import { DemoProvider } from "@/components/demo/demo-provider";
import { DEMO_SPACE_NAME } from "@/lib/demo/generate";
import { getT } from "@/lib/i18n/server";

/**
 * Public demo: the real screens on a sample family's data. Everything below
 * runs in the visitor's browser; there is no Supabase, server action or API
 * call anywhere under /demo (and proxy.ts skips the session check for it).
 */
export default async function DemoLayout({ children }: LayoutProps<"/demo">) {
  const t = await getT();

  return (
    <DemoProvider now={new Date().toISOString()}>
      <AppShell
        name={DEMO_SPACE_NAME}
        action={
          <Link
            href="/login"
            className="group -mr-1 inline-flex h-12 shrink-0 items-center rounded-full px-1 text-[15px] font-semibold text-paper outline-none"
          >
            <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink pr-4 pl-3.5 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background">
              <LogIn className="size-[18px]" aria-hidden />
              {t.login.login}
            </span>
          </Link>
        }
        banner={
          <p className="mx-auto mb-3 w-full max-w-md px-5 text-[13px] text-ink-2">{t.demo.banner}</p>
        }
      >
        {children}
      </AppShell>
    </DemoProvider>
  );
}
