"use client";

import { useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { installMode, isIOS, type InstallMode } from "@/lib/install-platform";

type InstallPromptEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "rz-install-dismissed";

// Module-level, so the event is caught even if it fires before React renders the banner.
let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button instead of the mini-infobar
    deferredPrompt = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    emit();
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", cb);
  };
}

function getMode(): InstallMode {
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    // storage blocked: just show the banner
  }
  return installMode({
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    dismissed,
    hasPrompt: deferredPrompt !== null,
    ios: isIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints),
  });
}

/** "App install karo" banner under the header, until installed or dismissed. */
export function InstallBanner() {
  const mode = useSyncExternalStore(subscribe, getMode, () => "hidden" as InstallMode);
  const [guideOpen, setGuideOpen] = useState(false);

  if (mode === "hidden") return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    emit();
  }

  async function install() {
    const event = deferredPrompt;
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    deferredPrompt = null; // a prompt can only be used once
    if (outcome === "dismissed") dismiss();
    else emit();
  }

  return (
    <>
      <div className="mx-auto mt-2 flex w-[calc(100%-2rem)] max-w-[calc(28rem-2rem)] items-center gap-2 rounded-xl bg-primary/10 py-1 pr-1 pl-3">
        <Download className="size-5 shrink-0 text-primary" aria-hidden />
        <p className="flex-1 text-sm leading-tight">Rozmarra ko phone pe app ki tarah rakho</p>
        <Button
          type="button"
          onClick={mode === "prompt" ? install : () => setGuideOpen(true)}
          className="h-10 rounded-lg px-3 text-sm"
        >
          {mode === "prompt" ? "Install karo" : "Kaise?"}
        </Button>
        <button
          type="button"
          onClick={dismiss}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-primary/10"
        >
          <X className="size-5" aria-hidden />
          <span className="sr-only">Baad mein</span>
        </button>
      </div>

      {mode === "ios" && (
        <Sheet open={guideOpen} onOpenChange={setGuideOpen}>
          <SheetContent
            side="bottom"
            className="mx-auto w-full max-w-md rounded-t-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
          >
            <SheetHeader className="pb-0">
              <SheetTitle className="text-xl">iPhone pe install karo</SheetTitle>
              <SheetDescription>Safari mein yeh 3 steps:</SheetDescription>
            </SheetHeader>
            <ol className="flex flex-col gap-3 px-4">
              <Step n={1} icon={<Share className="size-6 text-[#007aff]" aria-hidden />}>
                Neeche (ya upar) <strong>Share</strong> button dabao
              </Step>
              <Step n={2} icon={<SquarePlus className="size-6" aria-hidden />}>
                Neeche scroll karke <strong>Add to Home Screen</strong> chuno
              </Step>
              <Step n={3} icon={<span className="font-semibold text-[#007aff]">Add</span>}>
                Upar right mein <strong>Add</strong> dabao
              </Step>
            </ol>
            <p className="px-4 text-sm text-muted-foreground">
              Phir home screen pe Rozmarra ka icon aa jayega. Wahan se kholo.
            </p>
            <div className="px-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setGuideOpen(false);
                  dismiss();
                }}
                className="h-12 w-full rounded-xl text-base"
              >
                Ho gaya
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border p-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {n}
      </span>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        {icon}
      </span>
      <span className="text-base">{children}</span>
    </li>
  );
}
