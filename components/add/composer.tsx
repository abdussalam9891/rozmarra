"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { FieldError } from "@/components/field-error";
import { useT } from "@/components/i18n/i18n-provider";
import { isLongText, MAX_TEXT, WARN_TEXT } from "@/lib/parse/types";
import { cn } from "@/lib/utils";

const EXAMPLE_MS = 3000;

type Props = {
  text: string;
  onText: (text: string) => void;
  onRead: () => void;
  reading: boolean;
  /** Nothing could be read from this text. */
  failed: boolean;
  /** A save just went through: a tick over the empty box, until it fades or the next word is typed. */
  done: boolean;
  /** The tappable examples and the three steps under the card. */
  examples: boolean;
};

/** The hero of the Add screen: write expenses like a message, then "Samjho". */
export function Composer({ text, onText, onRead, reading, failed, done, examples }: Props) {
  const t = useT();
  const box = useRef<HTMLTextAreaElement>(null);
  const blank = text.trim() === "";
  // Never cut off: over the limit it all stays in the box, and "Samjho" waits.
  const tooLong = text.length > MAX_TEXT;
  const chips = t.add.quickExamples.slice(0, 3);

  // Three lines, growing with the text up to six (min/max-height do the stopping).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  function fill(example: string) {
    onText(example);
    const el = box.current;
    if (!el) return;
    el.focus();
    // After React has put the text in: the cursor goes to its end.
    requestAnimationFrame(() => el.setSelectionRange(example.length, example.length));
  }

  return (
    <div className="rz-enter flex flex-col gap-2">
      <div
        className="relative rounded-[20px] bg-surface ring-1 ring-ink/15 focus-within:ring-2 focus-within:ring-ring"
        aria-busy={reading}
      >
        {reading && (
          <span aria-hidden className="rz-thinking pointer-events-none absolute -inset-[3px] rounded-[23px] ring-3 ring-brand-ink/35" />
        )}
        {/* The padding is out here, not on the box: scrolled text stops at it instead of at the border. */}
        <label className="relative block cursor-text px-4 pt-4 pb-2">
          <span className="sr-only">{t.add.quickLabel}</span>
          <textarea
            ref={box}
            id="quick_text"
            rows={3}
            autoFocus
            autoComplete="off"
            enterKeyHint="go"
            value={text}
            readOnly={reading}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => {
              // Shift+Enter is a new line. isComposing: Enter is picking a word in the keyboard's list.
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              if (!blank && !tooLong && !reading) onRead();
            }}
            aria-invalid={tooLong || undefined}
            aria-describedby="quick_message quick_count"
            // 3 to 6 whole lines of 26px, so none is ever half shown.
            className="block max-h-[156px] min-h-[78px] w-full resize-none bg-transparent text-[18px] leading-[26px] text-ink outline-none"
          />
          {text === "" && !done && <RotatingExample examples={t.add.quickExamples} />}
        </label>
        <div className="flex items-center justify-between gap-3 p-2 pl-4">
          <p
            id="quick_count"
            className={cn("text-sm tabular-nums", text.length > WARN_TEXT ? "font-semibold text-danger" : "text-ink-2")}
          >
            {text.length}/{MAX_TEXT}
          </p>
          <button
            type="button"
            onClick={onRead}
            data-primary
            disabled={blank || tooLong || reading}
            className={cn(
              "relative flex h-12 items-center gap-2 overflow-hidden rounded-full px-5 text-base font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
              reading
                ? "rz-shimmer bg-primary text-primary-foreground"
                : blank || tooLong
                  ? "bg-sunk text-ink-2"
                  : "bg-primary text-primary-foreground",
            )}
          >
            {reading ? t.add.quickReading : t.add.quickRead}
            {!reading && <ArrowRight className="size-[18px]" aria-hidden />}
          </button>
        </div>
        {done && (
          <p
            role="status"
            className="rz-enter pointer-events-none absolute inset-x-0 top-0 flex h-[98px] items-center justify-center gap-3 text-[18px] font-semibold"
          >
            <span className="rz-coin-pop flex size-11 items-center justify-center rounded-full bg-gold text-gold-ink">
              <Check className="size-6" strokeWidth={2.5} aria-hidden />
            </span>
            {t.add.savedTick}
          </p>
        )}
      </div>

      <div role="status" id="quick_message" className="px-1 text-sm font-medium empty:hidden">
        {tooLong ? (
          <FieldError>{t.add.quickTooLong}</FieldError>
        ) : reading && isLongText(text) ? (
          <span className="text-ink-2">{t.add.quickReadingLong}</span>
        ) : failed ? (
          <FieldError>{t.add.quickFailed}</FieldError>
        ) : null}
      </div>

      {/* Gone once something of their own is typed, so a stray tap can't replace it. */}
      {examples && !reading && (blank || chips.includes(text)) && (
        <ul className="flex flex-wrap gap-x-2" aria-label={t.add.quickExamplesAria}>
          {chips.map((example) => (
            <li key={example}>
              <button type="button" onClick={() => fill(example)} className="group flex h-12 items-center outline-none">
                <span className="flex h-9 items-center rounded-full bg-sunk px-3.5 text-sm font-medium whitespace-nowrap text-ink-2 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                  {example}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {examples && !reading && blank && (
        <section aria-labelledby="quick_how" className="pt-1">
          <h2 id="quick_how" className="eyebrow pb-1.5">
            {t.add.quickHowTitle}
          </h2>
          <ol className="flex flex-col gap-1">
            {t.add.quickHow.map((step, i) => (
              <li key={step} className="flex items-baseline gap-2.5 text-base text-ink-2">
                <span aria-hidden className="w-3 font-semibold text-brand-ink tabular-nums">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/** Drawn over the empty box instead of `placeholder`, which can't fade. */
function RotatingExample({ examples }: { examples: string[] }) {
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setAt((i) => i + 1), EXAMPLE_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <span
      key={at}
      aria-hidden
      className={cn("pointer-events-none absolute inset-x-4 top-4 truncate text-[18px] leading-[26px] text-ink-2", at > 0 && "rz-example")}
    >
      {examples[at % examples.length]}
    </span>
  );
}
