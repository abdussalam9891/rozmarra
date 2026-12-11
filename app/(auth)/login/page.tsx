import type { Metadata } from "next";
import Link from "next/link";
import { Play } from "lucide-react";
import { FieldError } from "@/components/field-error";
import { LoginForm } from "@/components/auth/login-form";
import { PrivacyLink } from "@/components/privacy/privacy-link";
import { LogoMark } from "@/components/logo-mark";
import { LangSwitch } from "@/components/prefs/lang-switch";
import { safeNext } from "@/lib/auth/safe-next";
import { getT } from "@/lib/i18n/server";
import { DEMO_PATHS } from "@/lib/paths";

export const metadata: Metadata = { title: "Login · Rozmarra" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [params, t] = await Promise.all([searchParams, getT()]);
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const errorKey = typeof params.error === "string" ? params.error : null;
  const error = errorKey ? (errorKey === "google" ? t.login.errorGoogle : t.login.errorLink) : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-10 px-5 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <header className="rz-enter flex flex-col gap-6">
        <LogoMark size={64} label="Rozmarra" />
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-[40px] leading-[1.05]">
            {t.login.headlineTop}
            <br />
            <em className="italic">{t.login.headlineEm}</em>
          </h1>
          <p className="text-[17px] text-ink-2">{t.login.subtitle}</p>
        </div>
      </header>

      {/* Actions sit low, where the thumb is. */}
      <div className="rz-enter rz-enter-2 mt-auto flex flex-col gap-4">
        {error && (
          <FieldError
            role="alert"
            className="rounded-[14px] bg-surface p-3"
          >
            {error}
          </FieldError>
        )}
        <LoginForm next={next} />
        <Link
          href={DEMO_PATHS.add}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-surface px-3 text-[15px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Play className="size-[18px] text-ink-2" aria-hidden />
          {t.login.demo}
        </Link>
        <LangSwitch next={next} />
        <PrivacyLink className="flex h-12 items-center justify-center self-center rounded-full px-3 text-[13px] text-ink-2 underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t.privacy.title}
        </PrivacyLink>
      </div>
    </main>
  );
}
