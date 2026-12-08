import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { safeNext } from "@/lib/auth/safe-next";

export const metadata: Metadata = { title: "Login · Rozmarra" };

const ERRORS: Record<string, string> = {
  google: "Google login poora nahi hua. Dobara try karo.",
  link: "Yeh link expire ho gaya ya pehle use ho chuka hai. Naya link mangao.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const errorKey = typeof params.error === "string" ? params.error : null;
  const error = errorKey ? (ERRORS[errorKey] ?? ERRORS.link) : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-10">
      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Rozmarra</h1>
        <p className="text-base text-muted-foreground">Roz ka hisaab, poore ghar ka.</p>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <LoginForm next={next} />
    </main>
  );
}
