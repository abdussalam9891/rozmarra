"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/i18n-provider";
import { OPENED_DELETED_KEY } from "@/lib/deleted-bills";
import { IconBadge, RowChevron, rowClass } from "./settings-ui";

/** Settings row that opens Recently deleted, letting its ← go back to Settings. */
export function DeletedLink() {
  const t = useT();
  return (
    <Link
      href="/settings/deleted"
      className={rowClass}
      onClick={() => {
        try {
          sessionStorage.setItem(OPENED_DELETED_KEY, "1");
        } catch {
          // storage blocked: ← will use its fallback
        }
      }}
    >
      <IconBadge>
        <Trash2 className="size-5" aria-hidden />
      </IconBadge>
      <span className="flex-1">{t.deleted.open}</span>
      <RowChevron />
    </Link>
  );
}
