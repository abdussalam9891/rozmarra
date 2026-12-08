/**
 * Sanitises a post-login redirect target taken from a query string.
 * Only same-origin absolute paths are allowed, so `?next=` can't be used
 * to bounce users to another site (open redirect).
 */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  // Must be a path on this origin: "/x", but not "//evil.com" or "/\evil.com".
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  // Reject control characters (e.g. "/\t/evil.com" is normalised by browsers).
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  return next;
}
