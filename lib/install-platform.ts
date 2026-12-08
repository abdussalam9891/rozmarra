/** Pure helpers for the install banner, kept separate so they can be unit-tested. */

export type InstallMode = "hidden" | "prompt" | "ios";

export function isIOS(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  // iPadOS 13+ reports itself as a Mac; touch support gives it away.
  return platform === "MacIntel" && maxTouchPoints > 1;
}

/**
 * What the banner should offer:
 *   - nothing when already installed (standalone) or dismissed,
 *   - the browser's own install dialog when it gave us one (Android Chrome, desktop Chrome/Edge),
 *   - the manual Share → Add to Home Screen guide on iPhone/iPad (Safari has no install API).
 */
export function installMode(env: {
  standalone: boolean;
  dismissed: boolean;
  hasPrompt: boolean;
  ios: boolean;
}): InstallMode {
  if (env.standalone || env.dismissed) return "hidden";
  if (env.hasPrompt) return "prompt";
  if (env.ios) return "ios";
  return "hidden";
}
