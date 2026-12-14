"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { BellRing } from "lucide-react";
import { notify } from "@/lib/notify";
import { useT } from "@/components/i18n/i18n-provider";
import { IconBadge, rowClass } from "@/components/settings/settings-ui";
import { removePushSubscriptionAction, savePushSubscriptionAction } from "@/lib/actions/reminders";
import { cn } from "@/lib/utils";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type Support = "checking" | "yes" | "install-first" | "no";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const noopSubscribe = () => () => {};

function detect(): Support {
  if (!PUBLIC_KEY) return "no";
  const hasPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  // iPhone only allows web push for apps added to the home screen (iOS 16.4+).
  if (ios && !standalone) return "install-first";
  return hasPush ? "yes" : "no";
}

/** Settings row: "Roz shaam 8 baje yaad dilao" on/off for this phone. */
export function ReminderToggle() {
  const t = useT();
  // Browser capabilities don't change while the page is open: read once, "checking" on the server.
  const support = useSyncExternalStore<Support>(noopSubscribe, detect, () => "checking");
  const [on, setOn] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (support !== "yes") return;
    void navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setOn(Boolean(sub)))
      .catch(() => undefined);
  }, [support]);

  function toggle() {
    start(async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (on) {
          if (existing) {
            await removePushSubscriptionAction(existing.endpoint);
            await existing.unsubscribe();
          }
          setOn(false);
          notify.info(t.reminders.off);
          return;
        }
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          notify.error(t.reminders.blocked);
          return;
        }
        const sub =
          existing ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY),
          }));
        const res = await savePushSubscriptionAction(sub.toJSON());
        if (!res.ok) {
          notify.error(t.err.generic);
          return;
        }
        setOn(true);
        notify.success(t.reminders.on);
      } catch {
        notify.error(t.err.generic);
      }
    });
  }

  if (support === "checking" || support === "no") return null;

  if (support === "install-first") {
    return (
      <div className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
        <IconBadge>
          <BellRing className="size-5" aria-hidden />
        </IconBadge>
        <span className="flex-1 text-base text-ink-2">{t.reminders.installFirst}</span>
      </div>
    );
  }

  return (
    <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={toggle} className={rowClass}>
      <IconBadge>
        <BellRing className="size-5" aria-hidden />
      </IconBadge>
      <span className="flex flex-1 flex-col">
        <span>{t.reminders.label}</span>
        <span className="text-sm text-ink-2">{t.reminders.hint}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-[var(--dur-state)]",
          on ? "bg-brand" : "bg-sunk",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-6 rounded-full bg-primary-foreground shadow-sm transition-transform duration-[var(--dur-state)]",
            on && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
