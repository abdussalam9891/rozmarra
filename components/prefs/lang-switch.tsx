import Link from "next/link";
import { Languages } from "lucide-react";

/**
 * "Change language" on the login screen: opens the language picker (/start),
 * which comes back here. Worded in Hindi and English on purpose, so it can be
 * found by someone who can't read the language the app is in.
 */
export function LangSwitch({ next }: { next: string }) {
  return (
    <Link
      href={next === "/" ? "/start" : `/start?next=${encodeURIComponent(next)}`}
      className="mx-auto flex min-h-12 items-center gap-2 rounded-full px-4 text-[13px] font-medium text-ink-2 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Languages className="size-4" aria-hidden />
      <span>
        <span lang="hi-IN">भाषा</span> · Language
      </span>
    </Link>
  );
}
