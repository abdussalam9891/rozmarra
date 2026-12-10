// Apart from lib/family-card.ts so the demo, which stores nothing, never loads it.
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
