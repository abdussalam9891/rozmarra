import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { WelcomeForms } from "@/components/spaces/welcome-forms";
import { getMySpaces, getSessionUser } from "@/lib/spaces";

export const metadata: Metadata = { title: "Ghar chuno · Rozmarra" };

export default async function WelcomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const spaces = await getMySpaces(user.id);
  const firstName = user.fullName?.split(" ")[0];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
      {spaces.length > 0 && (
        <Link
          href="/add"
          className="-ml-2 inline-flex h-12 w-fit items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-5" />
          Wapas
        </Link>
      )}

      <header className="space-y-1">
        <h1 className="text-2xl font-bold">
          {firstName ? `Salaam, ${firstName}!` : "Salaam!"}
        </h1>
        <p className="text-base text-muted-foreground">
          {spaces.length > 0
            ? "Ek aur ghar banao, ya kisi ka invite code daalo."
            : "Shuru karne ke liye apna ghar banao, ya ghar wale ka invite code daalo."}
        </p>
      </header>

      <WelcomeForms defaultName={user.fullName ?? ""} />
    </main>
  );
}
