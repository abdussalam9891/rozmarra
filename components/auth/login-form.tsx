"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/components/i18n/i18n-provider";
import { errText } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { emailSchema, otpSchema } from "@/lib/validation/spaces";
import { GoogleIcon } from "./google-icon";

const RESEND_SECONDS = 60;

type Step = "start" | "email" | "code";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const t = useT();
  const [step, setStep] = useState<Step>("start");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"google" | "send" | "verify" | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function signInWithGoogle() {
    setBusy("google");
    const supabase = createClient();
    const redirectTo = new URL("/auth/callback", window.location.origin);
    redirectTo.searchParams.set("next", next);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo.toString() },
    });
    // On success the browser is already navigating to Google.
    if (error) {
      setBusy(null);
      toast.error(t.login.googleFailed);
    }
  }

  async function sendLink(e?: React.FormEvent) {
    e?.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      toast.error(errText(t, parsed.error.issues[0].message));
      return;
    }

    setBusy("send");
    const supabase = createClient();
    // No query string here: the email template appends "?token_hash=…&type=email"
    // to this URL. (So an email-link login always lands on "/"; the code path keeps `next`.)
    const emailRedirectTo = `${window.location.origin}/auth/confirm`;
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data,
      options: { emailRedirectTo, shouldCreateUser: true },
    });
    setBusy(null);

    if (error) {
      toast.error(
        error.status === 429
          ? t.login.tooManyTries
          : t.login.emailFailed,
      );
      return;
    }
    setEmail(parsed.data);
    setCode("");
    setStep("code");
    setCooldown(RESEND_SECONDS);
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    const parsed = otpSchema.safeParse(code);
    if (!parsed.success) {
      toast.error(errText(t, parsed.error.issues[0].message));
      return;
    }

    setBusy("verify");
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: parsed.data,
      type: "email",
    });
    if (error) {
      setBusy(null);
      toast.error(t.login.codeWrong);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Primary: Google */}
      <Button
        type="button"
        onClick={signInWithGoogle}
        disabled={busy !== null}
        className="h-14 w-full gap-3 rounded-xl text-base"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-white">
          <GoogleIcon className="size-5" />
        </span>
        {busy === "google" ? t.login.googleOpening : t.login.google}
      </Button>

      <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        {t.login.or}
        <span className="h-px flex-1 bg-border" />
      </div>

      {/* Secondary: email link + code */}
      {step === "start" && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setStep("email");
          }}
          className="h-12 w-full gap-2 rounded-xl text-base"
        >
          <Mail className="size-5" />
          {t.login.withEmail}
        </Button>
      )}

      {step === "email" && (
        <form onSubmit={sendLink} className="flex flex-col gap-3" noValidate>
          <Label htmlFor="email" className="text-base">
            {t.login.yourEmail}
          </Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoFocus
            placeholder={t.login.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 text-base"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={busy !== null}
            className="h-12 w-full rounded-xl text-base"
          >
            {busy === "send" ? t.login.sending : t.login.sendLink}
          </Button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={verifyCode} className="flex flex-col gap-3" noValidate>
          <p className="text-base">
            {t.login.sentBefore}
            <strong className="break-all">{email}</strong>
            {t.login.sentAfter}
            <span className="whitespace-nowrap">{t.login.sentCodeHint}</span>
          </p>
          <Label htmlFor="otp" className="sr-only">
            {t.login.codeLabel}
          </Label>
          <Input
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={12}
            autoFocus
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="h-14 text-center font-mono text-2xl tracking-[0.3em]"
          />
          <Button
            type="submit"
            disabled={busy !== null}
            className="h-12 w-full rounded-xl text-base"
          >
            {busy === "verify" ? t.login.checking : t.login.login}
          </Button>
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              className="h-12 px-3 text-sm"
              onClick={() => {
                setStep("email");
              }}
            >
              {t.login.changeEmail}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-12 px-3 text-sm"
              disabled={cooldown > 0 || busy !== null}
              onClick={() => sendLink()}
            >
              {cooldown > 0 ? t.login.resendIn(cooldown) : t.login.resend}
            </Button>
          </div>
        </form>
      )}

    </div>
  );
}
