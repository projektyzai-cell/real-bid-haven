import { describe, expect, test } from "bun:test";
import { classifyError } from "../src/lib/friendly-error";
import { passportExpiryDaysLeft } from "../src/lib/passport-presentation";

describe("error notifications always give a next step", () => {
  test("a bare 'an error occurred' is replaced", () => {
    for (const vague of ["Wystąpił błąd", "Błąd", "", undefined]) expect(classifyError(vague)).toBe("generic");
  });
  test("technical messages are replaced by the matching plain one", () => {
    expect(classifyError("TypeError: Failed to fetch")).toBe("network");
    expect(classifyError('new row violates row-level security policy for table "x"')).toBe("permission");
    expect(classifyError("duplicate key value violates unique constraint")).toBe("duplicate");
    expect(classifyError("invalid input syntax for type uuid")).toBe("generic");
  });
  test("messages written for people are shown as written", () => {
    expect(classifyError("Podane hasło jest za krótkie (min. 8 znaków)")).toBeNull();
    expect(classifyError("Wprowadź prawidłowy numer telefonu")).toBeNull();
  });
});

describe("passport expiry reminder", () => {
  const now = new Date("2027-03-03T12:00:00Z");
  test("is shown 14 days before expiry", () => {
    expect(passportExpiryDaysLeft("2027-03-17T12:00:00Z", now)).toBe(14);
    expect(passportExpiryDaysLeft("2027-03-04T00:00:00Z", now)).toBe(1);
  });
  test("is not shown earlier, after expiry or without a passport", () => {
    expect(passportExpiryDaysLeft("2027-03-18T12:00:00Z", now)).toBeNull();
    expect(passportExpiryDaysLeft("2027-03-03T11:00:00Z", now)).toBeNull();
    expect(passportExpiryDaysLeft(null, now)).toBeNull();
  });
});
