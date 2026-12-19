export type PassportData = {
  displayName: string;
  /** Only supplied by the existing authenticated owner view. */
  firstName?: string | null;
  lastName?: string | null;
  showIdentityName?: boolean;
  serial: string;
  issuedAt: string | null;
  expiresAt: string | null;
  score: number;
  incomeVerified: boolean;
  identityVerified: boolean;
  contractValid: boolean;
  socialVerified: boolean;
  leaseCount: number;
  internalLeaseCount?: number;
  socials: { linkedin?: string | null; facebook?: string | null; instagram?: string | null };
  city?: string | null;
  acceptsOccasionalLease?: boolean;
  acceptsOneMonthDeposit?: boolean;
  isStudent?: boolean;
  hasGuarantor?: boolean;
  hasTenantInsurance?: boolean;
  bio?: string | null;
  avatarUrl?: string | null;
  educationVerified?: boolean;
  contactVerified?: boolean;
  creditScoreVerified?: boolean;
  profileCompletionPct?: number;
};

export const MISSING_PASSPORT_NAME = "Imię i nazwisko nie zostały uzupełnione";

export function passportName(data: Pick<PassportData, "displayName" | "firstName" | "lastName" | "showIdentityName">): string {
  // Do not infer or fetch identity names for public/shared views.
  if (!data.showIdentityName) return data.displayName;
  const first = data.firstName?.trim();
  const last = data.lastName?.trim();
  return first && last ? `${first} ${last}` : MISSING_PASSPORT_NAME;
}

export function passportTrustLabel(score: number): string {
  if (score >= 86) return "Ekspert poziom zaufania";
  if (score >= 60) return "Wysoki poziom zaufania";
  if (score >= 30) return "Średni poziom zaufania";
  return "Niski poziom zaufania";
}

export function passportTier(score: number): string {
  return score >= 86 ? "Najemca Ekspert" : score >= 60 ? "Najemca Premium" : score >= 30 ? "Najemca Standard" : "Najemca Nowy";
}

export function passportAspects(data: PassportData): { label: string; sub: string }[] {
  const result = [
    { label: "Tożsamość (Anty-fraud)", sub: "Skan dokumentu tożsamości został pomyślnie zweryfikowany" },
    { label: "Stabilność finansowa", sub: "Miesięczny dochód i zatrudnienie zostały pomyślnie zweryfikowane" },
  ];
  if (data.socials.facebook) result.push({ label: "Konto Facebook", sub: "Profil społecznościowy został pomyślnie zweryfikowany" });
  if (data.socials.linkedin) result.push({ label: "Konto LinkedIn", sub: "Profil zawodowy został pomyślnie zweryfikowany" });
  if (data.socials.instagram) result.push({ label: "Konto Instagram", sub: "Profil społecznościowy został pomyślnie zweryfikowany" });
  result.push({ label: "Dane kontaktowe", sub: "Adres e-mail został pomyślnie zweryfikowany" });
  return result;
}

export function passportDeclarations(data: PassportData): string[] {
  const result: string[] = [];
  if (data.acceptsOccasionalLease) result.push("Wyraża pełną zgodę na zawarcie umowy najmu okazjonalnego (notarialne poddanie się egzekucji).");
  if (data.isStudent) result.push("Zadeklarowano status aktywnego studenta (próg dochodowy uznaniowy 3001–5000 zł netto).");
  if (data.acceptsOneMonthDeposit) result.push("Akceptuje w pełni wpłatę standardowej kaucji jednomiesięcznej.");
  if (data.hasTenantInsurance) result.push("Deklaruje posiadanie lub pełną gotowość do wykupienia Ubezpieczenia OC najemcy na własny koszt.");
  if (data.hasGuarantor) result.push("Posiada dodatkową możliwość pełnego poręczenia umowy najmu przez osobę trzecią z udokumentowanymi dochodami.");
  return result;
}
/** Bio lengths tried in order until the PDF fits one A4 page; 0 drops the section. */
export const PASSPORT_PDF_BIO_LIMITS = [900, 600, 400, 250, 120, 0] as const;

/** Shortens the bio at a word boundary so the PDF stays on a single page. */
export function passportBioExcerpt(bio: string | null | undefined, limit: number): string {
  const text = (bio ?? "").replace(/\s+/g, " ").trim();
  if (limit <= 0 || !text) return "";
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** Days before expiry during which the owner is reminded to renew. */
export const PASSPORT_EXPIRY_NOTICE_DAYS = 14;

/** Whole days left until the passport expires, or null when no reminder is due (no date, already expired, or further away than the notice period). */
export function passportExpiryDaysLeft(expiresAt: string | null | undefined, now: Date): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now.getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const days = Math.ceil(ms / 86_400_000);
  return days <= PASSPORT_EXPIRY_NOTICE_DAYS ? days : null;
}
