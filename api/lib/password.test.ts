import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies the correct password without storing plaintext", async () => {
    const encoded = await hashPassword("a-long-test-password");
    expect(encoded.startsWith("scrypt$")).toBe(true);
    expect(encoded).not.toContain("a-long-test-password");
    await expect(verifyPassword("a-long-test-password", encoded)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", encoded)).resolves.toBe(false);
  });
});
