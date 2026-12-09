import { describe, expect, it } from "vitest";
import { whatsAppInviteUrl } from "./invite";

describe("whatsAppInviteUrl", () => {
  it("builds a wa.me link with the code, space name and login URL", () => {
    const url = new URL(whatsAppInviteUrl("Salam & Family", "AB3K9Z", "https://rozmarra.vercel.app"));
    expect(url.origin).toBe("https://wa.me");
    const text = url.searchParams.get("text") ?? "";
    expect(text).toContain('"Salam & Family"');
    expect(text).toContain("AB3K9Z");
    expect(text).toContain("https://rozmarra.vercel.app/login");
  });

  it("encodes characters that would break the query string", () => {
    const url = whatsAppInviteUrl("A&B #1", "AB3K9Z", "http://localhost:3000");
    expect(url).not.toContain("&B");
    expect(url).not.toContain("#1");
  });
});
