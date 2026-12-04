import { describe, expect, it } from "vitest";
import { PASSWORD_MIN_LENGTH, passwordPolicyError } from "./security-limits";

describe("passwordPolicyError", () => {
  it("accepts a password of exactly the minimum length with a special character", () => {
    const password = "abcdefg!";
    expect(password.length).toBe(PASSWORD_MIN_LENGTH);
    expect(passwordPolicyError(password)).toBeNull();
  });

  it("rejects a password one character too short, even with a special character", () => {
    expect(passwordPolicyError("abcdef!")).toMatch(/at least 8 characters/);
  });

  it("rejects a long password without a special character", () => {
    expect(passwordPolicyError("abcdefgh1234")).toMatch(/special character/);
  });

  it("does not count whitespace as a special character", () => {
    expect(passwordPolicyError("abcd efgh")).toMatch(/special character/);
  });

  it("accepts each of the example special characters", () => {
    for (const char of ["!", "?", "#", "@"]) {
      expect(passwordPolicyError(`abcdefg${char}`)).toBeNull();
    }
  });

  it("reports the length problem first when both rules fail", () => {
    expect(passwordPolicyError("abc")).toMatch(/at least 8 characters/);
  });

  it("rejects the empty string", () => {
    expect(passwordPolicyError("")).not.toBeNull();
  });
});
