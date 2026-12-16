import { describe, expect, test } from "bun:test";
import { safeAuthRedirect } from "../src/lib/auth-redirect";

describe("Google OAuth return destination", () => {
  test("preserves the rental page requested before Google sign-in", () => {
    expect(safeAuthRedirect("/najem/nowa-oferta")).toBe("/najem/nowa-oferta");
  });
  test("rejects external destinations", () => {
    expect(safeAuthRedirect("https://example.com")).toBe("/");
    expect(safeAuthRedirect("//example.com")).toBe("/");
    expect(safeAuthRedirect("/\\example.com")).toBe("/");
  });
  test("does not return to the login callback itself", () => {
    expect(safeAuthRedirect("/auth?redirect=/auth")).toBe("/");
  });
});