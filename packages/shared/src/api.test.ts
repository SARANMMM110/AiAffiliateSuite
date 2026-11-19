import { describe, expect, it } from "vitest";
import { PaginationQuerySchema, RegisterSchema } from "./index.js";

describe("shared schemas", () => {
  it("accepts a valid registration payload", () => {
    const parsed = RegisterSchema.parse({
      email: "user@example.com",
      password: "Secret123",
      fullName: "Ada Lovelace",
      inviteToken: "invite-token-with-enough-length",
    });
    expect(parsed.email).toBe("user@example.com");
    expect(parsed.inviteToken).toBe("invite-token-with-enough-length");
  });

  it("rejects registration without invite token", () => {
    expect(() =>
      RegisterSchema.parse({
        email: "user@example.com",
        password: "Secret123",
      }),
    ).toThrow();
  });

  it("rejects weak passwords", () => {
    expect(() =>
      RegisterSchema.parse({
        email: "a@b.com",
        password: "short",
        inviteToken: "invite-token-with-enough-length",
      }),
    ).toThrow();
  });

  it("parses pagination defaults", () => {
    const parsed = PaginationQuerySchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(20);
  });
});
