import { describe, expect, test } from "bun:test";
import { contractNotice } from "../src/lib/chat-contract-notice";

describe("contract acceptance notices", () => {
  test("highlights either party's existing acceptance without claiming both signed", () => {
    for (const party of ["Najemca", "Wynajmujący"]) {
      const text = `${party} zaakceptował, że będzie stroną umowy najmu.`;
      expect(contractNotice(text)).toEqual({ title: "Akceptacja strony umowy", text });
    }
  });
  test("recognizes signing and completion events in both chat views", () => {
    expect(contractNotice("tenant_signed_awaiting_landlord")?.title).toBe("Najemca potwierdził podpisanie umowy");
    expect(contractNotice("landlord_signed_awaiting_tenant")?.title).toBe("Wynajmujący potwierdził podpisanie umowy");
    expect(contractNotice("lease_completed")?.title).toBe("Umowa zawarta obustronnie");
  });
  test("leaves ordinary conversation and other system notices unchanged", () => {
    for (const text of ["witam", "Czy zaakceptował Pan umowę?", "passport_shared", "both_accepted_intro"]) {
      expect(contractNotice(text)).toBeNull();
    }
  });
  test("asks the landlord to sign after the tenant filled rental dates", () => {
    expect(contractNotice("tenant_signed_awaiting_landlord")?.text).toBe(
      "Najemca podpisał umowę w portalu i uzupełnił daty najmu. Wynajmujący — teraz Twoja kolej: otwórz „Umowa podpisana”, sprawdź daty najmu i zatwierdź swój podpis.",
    );
  });
  test("asks the tenant to sign after the landlord filled rental dates", () => {
    expect(contractNotice("landlord_signed_awaiting_tenant")?.text).toBe(
      "Wynajmujący podpisał umowę w portalu i uzupełnił daty najmu. Najemca — teraz Twoja kolej: otwórz „Umowa podpisana”, sprawdź daty najmu i zatwierdź swój podpis.",
    );
  });
});