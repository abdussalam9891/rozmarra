import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      {spaces.length > 0 && (
        <Link
          href="/add"
          className="-ml-2 inline-flex h-12 w-fit items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-5" />
          {t.common.back}
        </Link>
      )}

      <header className="space-y-1">
        <h1 className="text-2xl font-bold">
          {t.welcome.hello(firstName)}
        </h1>
        <p className="text-base text-muted-foreground">
          {spaces.length > 0
            ? t.welcome.subtitleMore
            : t.welcome.subtitleFirst}
        </p>
      </header>

      <WelcomeForms defaultName={user.fullName ?? ""} />
    </main>
  );
}
