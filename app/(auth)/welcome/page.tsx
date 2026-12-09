import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/logo-mark";
import { WelcomeForms } from "@/components/spaces/welcome-forms";
import { getT } from "@/lib/i18n/server";
import { getMySpaces, getSessionUser } from "@/lib/spaces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getT()).welcome.pageTitle} · Rozmarra` };
}

export default async function WelcomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [spaces, t] = await Promise.all([getMySpaces(user.id), getT()]);
  const firstName = user.fullName?.split(" ")[0];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      {spaces.length > 0 && (
        <Link
          href="/add"
          className="group -mb-4 inline-flex h-12 w-fit items-center outline-none"
        >
          <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sunk pr-4 pl-3 text-[13px] font-medium text-ink group-focus-visible:ring-2 group-focus-visible:ring-ring">
            <ArrowLeft className="size-[18px]" aria-hidden />
            {t.common.back}
          </span>
        </Link>
      )}

      <header className="rz-enter flex flex-col gap-3">
        <LogoMark size={48} />
        <h1 className="font-display text-[40px] leading-[1.05]">
          {t.welcome.hello(firstName)}
        </h1>
        <p className="text-[15px] text-ink-2">
          {spaces.length > 0
            ? t.welcome.subtitleMore
            : t.welcome.subtitleFirst}
        </p>
      </header>

      <WelcomeForms defaultName={user.fullName ?? ""} />
    </main>
  );
}
