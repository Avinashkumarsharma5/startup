import { describe, expect, it } from "vitest";
import { getAuthErrorMessage } from "./supabaseAuth";

describe("authentication error mapping", () => {
  it("maps invalid credentials to a safe user message", () => {
    expect(getAuthErrorMessage({ message: "Invalid login credentials" })).toBe(
      "Email or password is incorrect.",
    );
  });

  it("maps rate limits without exposing service details", () => {
    expect(getAuthErrorMessage({ status: 429, message: "internal provider detail" })).toBe(
      "Too many attempts. Please wait a few minutes and try again.",
    );
  });

  it("provides a fallback for unknown errors", () => {
    expect(getAuthErrorMessage({}, "Authentication unavailable")).toBe(
      "Authentication unavailable",
    );
  });
});
