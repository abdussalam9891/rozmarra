/**
 * Pure logic for splitting one expense over several categories on the Add
 * screen. All money is integer paise, so the parts add up exactly or not at all.
 */
import { linePrice } from "@/lib/bill-draft";
import type { ErrorCode } from "@/lib/i18n";

export type SplitDraft = {
  /** Picked categories, in the order they were tapped. One = an ordinary bill. */
  ids: string[];
  /** What was typed in each category's box (rupees). */
  texts: Record<string, string>;
  /** The last box was typed in, so it no longer fills itself. */
  lastTyped: boolean;
};

export const emptySplit: SplitDraft = { ids: [], texts: {}, lastTyped: false };

/** Pick a category, or unpick it if it's already picked. Whichever box is now last fills itself. */
export function togglePick(d: SplitDraft, id: string): SplitDraft {
  if (!d.ids.includes(id)) return { ...d, ids: [...d.ids, id], lastTyped: false };
  const ids = d.ids.filter((x) => x !== id);
  // Back to one category: nothing typed here should come back in a later split.
  return { ids, texts: ids.length > 1 ? { ...d.texts, [id]: "" } : {}, lastTyped: false };
}

export function typePart(d: SplitDraft, id: string, text: string): SplitDraft {
  return {
    ...d,
    texts: { ...d.texts, [id]: text },
    lastTyped: id === d.ids.at(-1) ? true : d.lastTyped,
  };
}

/** Leaving the last box empty hands it back to auto-fill (not while it's being retyped). */
export function leavePart(d: SplitDraft, id: string): SplitDraft {
  const emptied = id === d.ids.at(-1) && (d.texts[id] ?? "").trim() === "";
  return emptied ? { ...d, lastTyped: false } : d;
}

export type SplitPart = { id: string; paise: number | null; invalid: boolean; auto: boolean };

export type Split = {
  parts: SplitPart[];
  /** Total minus the parts: above 0 = still left, below 0 = too much, null = can't tell yet. */
  left: number | null;
};

export function computeSplit(totalPaise: number | null, d: SplitDraft): Split {
  const parts: SplitPart[] = d.ids.map((id, i) => {
    const auto = i === d.ids.length - 1 && !d.lastTyped;
    if (auto) return { id, paise: null, invalid: false, auto };
    return { id, ...linePrice({ priceText: d.texts[id] ?? "" }), auto };
  });
  if (totalPaise === null || parts.some((p) => p.invalid)) return { parts, left: null };

  let left = totalPaise - parts.reduce((sum, p) => sum + (p.paise ?? 0), 0);
  const last = parts.at(-1);
  if (last?.auto && left > 0) {
    last.paise = left;
    left = 0;
  }
  return { parts, left };
}

/** What blocks saving a split, and the box to fix. Null: every part is above 0 and they add up exactly. */
export function splitProblem({ parts, left }: Split): { code: ErrorCode; id: string } | null {
  const invalid = parts.find((p) => p.invalid);
  if (invalid) return { code: "splitAmountInvalid", id: invalid.id };
  if (left === null) return { code: "amountMissing", id: parts[0].id };
  if (left !== 0) {
    // Too much: the last box may be a blank auto one, so point at one with an amount in it.
    const fix = left < 0 ? parts.findLast((p) => p.paise) : (parts.find((p) => !p.paise) ?? parts.at(-1));
    return { code: "splitMismatch", id: (fix ?? parts[0]).id };
  }
  const empty = parts.find((p) => !p.paise);
  return empty ? { code: "splitAmountMissing", id: empty.id } : null;
}
