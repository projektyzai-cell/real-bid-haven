export function contractNotice(content: string): { title: string; text: string } | null {
  if (/^(Najemca|Wynajmujący) zaakceptował, że będzie stroną umowy najmu\.$/.test(content)) {
    return { title: "Akceptacja strony umowy", text: content };
  }
  if (content === "tenant_signed_awaiting_landlord") {
    return { title: "Najemca potwierdził podpisanie umowy", text: "Najemca podpisał umowę i zaproponował daty. Wynajmujący — potwierdź swój podpis w oknie „Umowa podpisana”." };
  }
  if (content === "landlord_signed_awaiting_tenant") {
    return { title: "Wynajmujący potwierdził podpisanie umowy", text: "Wynajmujący podpisał umowę i zaproponował daty. Najemca — potwierdź swój podpis w oknie „Umowa podpisana”." };
  }
  if (content === "lease_completed") {
    return { title: "Umowa zawarta obustronnie", text: "Obie strony potwierdziły podpisanie umowy. Sprawdź sekcję „Aktywne i zakończone umowy”." };
  }
  return null;
}