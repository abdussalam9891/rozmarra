"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";
import { errText } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { emailSchema, otpSchema } from "@/lib/validation/spaces";
import { GoogleIcon } from "./google-icon";

const RESEND_SECONDS = 60;

const inkPill =
  "flex h-14 w-full items-center justify-center gap-3 rounded-full bg-ink text-[17px] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:bg-sunk disabled:text-ink-3";
const textButton =
  "flex h-12 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-medium text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:text-ink-3";
const well =
  "h-12 rounded-[14px] border-transparent bg-surface px-4 text-base focus-visible:border-transparent";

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
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={busy !== null}
        className={inkPill}
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-white">
          <GoogleIcon className="size-[18px]" />
        </span>
        {busy === "google" ? t.login.googleOpening : t.login.google}
      </button>

      {/* Secondary: email link + code, a quiet text button */}
      {step === "start" && (
        <button
          type="button"
          onClick={() => {
            setStep("email");
          }}
          className={cn(textButton, "w-full")}
        >
          <Mail className="size-[18px]" aria-hidden />
          {t.login.withEmail}
        </button>
      )}

      {step === "email" && (
        <form onSubmit={sendLink} className="flex flex-col gap-3" noValidate>
          <Label htmlFor="email" className="text-[13px] font-normal text-ink-2">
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
            className={well}
          />
          <button type="submit" disabled={busy !== null} className={cn(inkPill, "h-12 text-[15px]")}>
            {busy === "send" ? t.login.sending : t.login.sendLink}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={verifyCode} className="flex flex-col gap-3" noValidate>
          <p className="text-[15px] text-ink-2">
            {t.login.sentBefore}
            <strong className="font-semibold break-all text-ink">{email}</strong>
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
            className="h-16 rounded-[14px] border-transparent bg-sunk text-center font-mono text-[28px] tracking-[0.3em] focus-visible:border-transparent"
          />
          <button type="submit" disabled={busy !== null} className={inkPill}>
            {busy === "verify" ? t.login.checking : t.login.login}
          </button>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className={cn(textButton, "-ml-3 text-[13px]")}
              onClick={() => {
                setStep("email");
              }}
            >
              {t.login.changeEmail}
            </button>
            <button
              type="button"
              className={cn(textButton, "-mr-3 text-[13px]")}
              disabled={cooldown > 0 || busy !== null}
              onClick={() => sendLink()}
            >
              {cooldown > 0 ? t.login.resendIn(cooldown) : t.login.resend}
            </button>
          </div>
        </form>
      )}

    </div>
  );
}
