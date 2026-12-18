import { describe, expect, test } from "bun:test";
import { passportName, MISSING_PASSPORT_NAME } from "../src/lib/passport-presentation";

describe("passport identity presentation", () => {
  test("owner sees the same first and last name as the identity form", () => {
    expect(passportName({ displayName: "—", firstName: "  Daniel ", lastName: " Domański ", showIdentityName: true })).toBe("Daniel Domański");
  });
  test("missing either field shows the complete fallback instead of a dash", () => {
    for (const [firstName, lastName] of [["Daniel", ""], ["", "Domański"], ["", ""]]) {
      expect(passportName({ displayName: "—", firstName, lastName, showIdentityName: true })).toBe(MISSING_PASSPORT_NAME);
    }
  });
  test("public and shared presentations retain the existing display name", () => {
    expect(passportName({ displayName: "Użytkownik", firstName: "Daniel", lastName: "Domański" })).toBe("Użytkownik");
    expect(passportName({ displayName: "—", firstName: "Daniel", lastName: "Domański", showIdentityName: false })).toBe("—");
  });
});