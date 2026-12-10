/**
 * The one-time "add your family" card on the Add screen. It shows once per
 * home per phone, right after the home's very first expense is saved.
 */
import { getDict } from "@/lib/i18n";
import { LANGS } from "@/lib/prefs";

/**
 * A home made with "Akele shuru karo". The database has no flag for it, so it
 * is recognised by its ready-made name, in whichever language it was created.
 */
export function isSoloHome(spaceName: string): boolean {
  const name = spaceName.trim().toLowerCase();
  return LANGS.some((l) => getDict(l).welcome.soloSpaceName.toLowerCase() === name);
}

export function shouldShowFamilyCard(home: {
  /** This save was the first expense ever in the home. */
  firstSave: boolean;
  memberCount: number;
  spaceName: string;
  /** Already shown on this phone. */
  alreadyShown: boolean;
}): boolean {
  return home.firstSave && home.memberCount === 1 && !isSoloHome(home.spaceName) && !home.alreadyShown;
}

const key = (spaceId: string) => `rz-family-card-${spaceId}`;

export function familyCardShown(spaceId: string): boolean {
  try {
    return localStorage.getItem(key(spaceId)) !== null;
  } catch {
    return false; // storage blocked: the first-save rule alone keeps it to one time
  }
}

export function markFamilyCardShown(spaceId: string): void {
  try {
    localStorage.setItem(key(spaceId), "1");
  } catch {
    // storage blocked: fine, see above
  }
}
