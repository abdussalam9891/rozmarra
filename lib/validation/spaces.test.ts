import { describe, expect, it } from "vitest";
import {
  displayNameSchema,
  emailSchema,
  inviteCodeSchema,
  optionalDisplayNameSchema,
  otpSchema,
  spaceNameSchema,
} from "./spaces";

describe("inviteCodeSchema", () => {
  it("normalises case, spaces and dashes", () => {
    expect(inviteCodeSchema.parse("ab3-k9z")).toBe("AB3K9Z");
    expect(inviteCodeSchema.parse(" AB3 K9Z ")).toBe("AB3K9Z");
  });

  it("rejects wrong lengths", () => {
    expect(inviteCodeSchema.safeParse("AB3K9").success).toBe(false);
    expect(inviteCodeSchema.safeParse("AB3K9ZZ").success).toBe(false);
    expect(inviteCodeSchema.safeParse("").success).toBe(false);
  });
});

describe("spaceNameSchema", () => {
  it("trims and collapses whitespace", () => {
    expect(spaceNameSchema.parse("  Salam   Family ")).toBe("Salam Family");
  });

  it("rejects blank and too long", () => {
    expect(spaceNameSchema.safeParse("   ").success).toBe(false);
    expect(spaceNameSchema.safeParse("x".repeat(61)).success).toBe(false);
    expect(spaceNameSchema.safeParse("x".repeat(60)).success).toBe(true);
  });
});

describe("displayNameSchema", () => {
  it("requires 1-40 characters", () => {
    expect(displayNameSchema.parse(" Ammi ")).toBe("Ammi");
    expect(displayNameSchema.safeParse("").success).toBe(false);
    expect(displayNameSchema.safeParse("x".repeat(41)).success).toBe(false);
  });
});

describe("optionalDisplayNameSchema", () => {
  it("turns blank into undefined", () => {
    expect(optionalDisplayNameSchema.parse("")).toBeUndefined();
    expect(optionalDisplayNameSchema.parse("   ")).toBeUndefined();
    expect(optionalDisplayNameSchema.parse(undefined)).toBeUndefined();
    expect(optionalDisplayNameSchema.parse(" Abbu ")).toBe("Abbu");
  });
});

describe("emailSchema", () => {
  it("trims and lower-cases", () => {
    expect(emailSchema.parse("  Ammi@Gmail.com ")).toBe("ammi@gmail.com");
  });

  it("rejects non-emails", () => {
    expect(emailSchema.safeParse("ammi").success).toBe(false);
  });
});

describe("otpSchema", () => {
  it("accepts 6-10 digits, ignoring spaces", () => {
    expect(otpSchema.parse("123 456")).toBe("123456");
    expect(otpSchema.parse("12345678")).toBe("12345678");
  });

  it("rejects short codes", () => {
    expect(otpSchema.safeParse("12345").success).toBe(false);
    expect(otpSchema.safeParse("").success).toBe(false);
  });
});
