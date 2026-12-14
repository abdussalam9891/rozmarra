// Apart from lib/notify.ts so the demo, which stores nothing, never loads it.
const KEY = "rz-deleted-hint-shown";

/** Times this phone has shown the "Recently deleted" hint. Storage blocked: NaN, so it isn't shown. */
export function deletedHintShown(): number {
  try {
    return Number(localStorage.getItem(KEY) ?? "0");
  } catch {
    return Number.NaN;
  }
}

export function markDeletedHintShown(): void {
  try {
    localStorage.setItem(KEY, String((deletedHintShown() || 0) + 1));
  } catch {
    // storage blocked: fine, see above
  }
}
