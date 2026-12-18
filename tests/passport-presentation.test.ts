import { describe, expect, test } from "bun:test";
import { passportName, MISSING_PASSPORT_NAME, passportBioExcerpt, PASSPORT_PDF_BIO_LIMITS } from "../src/lib/passport-presentation";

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
describe("one-page passport PDF", () => {
  test("a short bio is kept whole", () => {
    expect(passportBioExcerpt("  Spokojny  najemca. ", 600)).toBe("Spokojny najemca.");
  });
  test("a long bio is cut at a word within the limit", () => {
    const excerpt = passportBioExcerpt("słowo ".repeat(400), 600);
    expect(excerpt.length).toBeLessThanOrEqual(601);
    expect(excerpt.endsWith("słowo…")).toBe(true);
  });
  test("the last fallback drops the bio so the page always fits", () => {
    expect(PASSPORT_PDF_BIO_LIMITS.at(-1)).toBe(0);
    expect(passportBioExcerpt("Opis", 0)).toBe("");
  });
});
