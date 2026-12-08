"use client";

import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { whatsAppInviteUrl } from "@/lib/invite";

export function InviteCard({ spaceName, code }: { spaceName: string; code: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Code copy ho gaya");
    } catch {
      // Clipboard can be blocked (e.g. old WebViews); the code is on screen anyway.
      toast.error("Copy nahi hua. Code dekh ke likh lo.");
    }
  }

  function share() {
    window.open(whatsAppInviteUrl(spaceName, code, window.location.origin), "_blank", "noopener");
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted p-4">
      <p className="text-sm text-muted-foreground">Invite code (ghar walon ko bhejo)</p>
      <p
        className="text-center font-mono text-3xl font-bold tracking-[0.3em] select-all"
        aria-label={`Invite code ${code.split("").join(" ")}`}
      >
        {code}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={copy}
          className="h-12 gap-2 rounded-lg bg-background text-base"
        >
          <Copy className="size-5" />
          Copy karo
        </Button>
        <Button
          type="button"
          onClick={share}
          className="h-12 gap-2 rounded-lg bg-[#1f9d55] text-base text-white hover:bg-[#1a8a4a]"
        >
          <MessageCircle className="size-5" />
          WhatsApp
        </Button>
      </div>
    </div>
  );
}
