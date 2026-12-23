import type { ScoreInput } from "@/lib/trust-score";

export const PASSPORT_NAME = "Paszport najemcy StaySafe";

export type SocialStatus = "approved" | "pending" | "rejected" | null;

export type PassportDeclarations = {
  occasionalLease: boolean;
  deposit: boolean;
  insurance: boolean;
  guarantor: boolean;
  petsKind: "none" | "has" | null;
  petsDetails: string | null;
  smoking: "non_smoker" | "outside_only" | null;
  household: "single" | "couple" | "family" | "roommates" | null;
  workMode: "onsite" | "hybrid" | "remote" | null;
  student: boolean;
  incomeSource: "uop" | "zlecenie" | "dzielo" | "dzialalnosc" | "rodzina" | null;
};

export type PassportData = {
  displayName: string;
  /** Only supplied by the authenticated owner view. */
  firstName?: string | null;
  lastName?: string | null;
  showIdentityName?: boolean;
  serial: string;
  issuedAt: string | null;
  expiresAt: string | null;
  score: number;
  avatarUrl: string | null;
  bio: string | null;
  city: string | null;
  /** Current city first, then cities of StaySafe and declared leases; never a street address. */
  cities: string[];
  completedLeases: number;
  avgLeaseDays: number | null;
  delayReports: number;
  avgRating: number | null;
  ratingCount: number;
  externalLeases: number;
  externalWithReferences: number;
  /** Review status only: social links are never part of a rendered passport. */
  socials: { linkedin: SocialStatus; instagram: SocialStatus; facebook: SocialStatus };
  declarations: PassportDeclarations;
};

export const SMOKING_LABELS = { non_smoker: "Niepalący", outside_only: "Pali wyłącznie na zewnątrz" } as const;
export const HOUSEHOLD_LABELS = { single: "Singiel", couple: "Para", family: "Rodzina z dziećmi", roommates: "Współlokatorzy" } as const;
export const WORK_MODE_LABELS = { onsite: "Stacjonarnie", hybrid: "Hybrydowo", remote: "Zdalnie" } as const;
export const INCOME_SOURCE_LABELS = {
  uop: "Praca na etacie",
  zlecenie: "Umowa zlecenie",
  dzielo: "Umowa o dzieło",
  dzialalnosc: "Prowadzę działalność gospodarczą",
  rodzina: "Pomagają mi rodzina",
} as const;

function oneOf<T extends string>(value: unknown, allowed: Record<T, string>): T | null {
  return typeof value === "string" && value in allowed ? (value as T) : null;
}
function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}
function count(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function social(value: unknown): SocialStatus {
  return value === "approved" || value === "pending" || value === "rejected" ? value : null;
}

/** Maps the database passport view (passport_view JSON) to the presentation model. */
export function passportFromView(view: unknown, options: { showIdentityName?: boolean } = {}): PassportData {
  const v = (view && typeof view === "object" ? view : {}) as Record<string, unknown>;
  const d = (v["declarations"] && typeof v["declarations"] === "object" ? v["declarations"] : {}) as Record<string, unknown>;
  const s = (v["socials"] && typeof v["socials"] === "object" ? v["socials"] : {}) as Record<string, unknown>;
  const rating = v["avg_rating"] === null || v["avg_rating"] === undefined ? null : Number(v["avg_rating"]);
  const days = v["avg_lease_days"] === null || v["avg_lease_days"] === undefined ? null : Number(v["avg_lease_days"]);
  return {
    displayName: text(v["display_name"]) ?? "—",
    ...(options.showIdentityName
      ? { firstName: text(v["first_name"]), lastName: text(v["last_name"]), showIdentityName: true }
      : {}),
    serial: text(v["serial"]) ?? "—",
    issuedAt: text(v["issued_at"]),
    expiresAt: text(v["expires_at"]),
    score: count(v["score"]),
    avatarUrl: text(v["avatar_url"]),
    bio: text(v["bio"]),
    city: text(v["city"]),
    cities: Array.isArray(v["cities"]) ? v["cities"].filter((c): c is string => typeof c === "string" && !!c.trim()) : [],
    completedLeases: count(v["completed_leases"]),
    avgLeaseDays: days !== null && Number.isFinite(days) ? days : null,
    delayReports: count(v["delay_reports"]),
    avgRating: rating !== null && Number.isFinite(rating) ? rating : null,
    ratingCount: count(v["rating_count"]),
    externalLeases: count(v["external_leases"]),
    externalWithReferences: count(v["external_with_references"]),
    socials: { linkedin: social(s["linkedin"]), instagram: social(s["instagram"]), facebook: social(s["facebook"]) },
    declarations: {
      occasionalLease: d["occasional_lease"] === true,
      deposit: d["deposit"] === true,
      insurance: d["insurance"] === true,
      guarantor: d["guarantor"] === true,
      petsKind: d["pets_kind"] === "none" || d["pets_kind"] === "has" ? d["pets_kind"] : null,
      petsDetails: text(d["pets_details"]),
      smoking: oneOf(d["smoking"], SMOKING_LABELS),
      household: oneOf(d["household"], HOUSEHOLD_LABELS),
      workMode: oneOf(d["work_mode"], WORK_MODE_LABELS),
      student: d["student"] === true,
      incomeSource: oneOf(d["income_source"], INCOME_SOURCE_LABELS),
    },
  };
}

/** The facts the score is calculated from. */
export function passportScoreInput(data: PassportData): ScoreInput {
  return {
    hasPhoto: !!data.avatarUrl,
    hasBio: !!data.bio?.trim(),
    completedLeases: data.completedLeases,
    avgLeaseDays: data.avgLeaseDays,
    delayReports: data.delayReports,
    avgRating: data.avgRating,
    externalLeases: data.externalLeases,
    linkedinApproved: data.socials.linkedin === "approved",
    instagramApproved: data.socials.instagram === "approved",
    facebookApproved: data.socials.facebook === "approved",
    occasionalLease: data.declarations.occasionalLease,
    deposit: data.declarations.deposit,
    insurance: data.declarations.insurance,
    guarantor: data.declarations.guarantor,
    smoking: data.declarations.smoking,
    student: data.declarations.student,
    incomeSource: data.declarations.incomeSource,
  };
}

export const MISSING_PASSPORT_NAME = "Imię i nazwisko nie zostały uzupełnione";

export function passportName(data: Pick<PassportData, "displayName" | "firstName" | "lastName" | "showIdentityName">): string {
  // Do not infer or fetch identity names for public/shared views.
  if (!data.showIdentityName) return data.displayName;
  const first = data.firstName?.trim();
  const last = data.lastName?.trim();
  return first && last ? `${first} ${last}` : MISSING_PASSPORT_NAME;
}

export function passportInitials(name: string): string {
  if (name === MISSING_PASSPORT_NAME) return "?";
  const parts = name.split(/\s+/).filter((part) => /\p{L}/u.test(part));
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase() || "?";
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

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10, mod100 = n % 100;
  if (n === 1) return one;
  return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
}

export function passportLeasesLabel(n: number): string {
  return `${n} ${plural(n, "udany najem", "udane najmy", "udanych najmów")}`;
}

export function passportExternalLabel(n: number): string {
  return `${n} ${plural(n, "zadeklarowany najem", "zadeklarowane najmy", "zadeklarowanych najmów")}`;
}

export function passportLocations(data: Pick<PassportData, "city" | "cities">): string {
  const all = [...(data.city ? [data.city] : []), ...data.cities];
  const unique = all.filter((city, i) => all.findIndex((other) => other.toLowerCase() === city.toLowerCase()) === i);
  return unique.length ? unique.join(" · ") : "Nie podano";
}

/** The four system metrics of beam 1, in display order. */
export function passportHistoryMetrics(data: PassportData): { label: string; value: string; clean?: boolean; note?: string }[] {
  return [
    { label: "Zawarte umowy w systemie", value: passportLeasesLabel(data.completedLeases) },
    { label: "Średnia długość umów", value: data.avgLeaseDays === null ? "Brak danych" : `${data.avgLeaseDays} dni` },
    {
      label: "Zgłoszenia nieterminowości",
      value: String(data.delayReports),
      clean: data.delayReports === 0,
      ...(data.delayReports > 0 ? { note: "Zgłoszone przez wynajmującego w systemie" } : {}),
    },
    { label: "Średnia ocen", value: data.avgRating === null ? "Brak ocen" : `${data.avgRating.toFixed(1).replace(".", ",")} / 10` },
  ];
}

/** Approved profiles only, as status text: the passport never shows links or handles. */
export function passportSocialChips(data: Pick<PassportData, "socials">): string[] {
  const chips: string[] = [];
  if (data.socials.linkedin === "approved") chips.push("LinkedIn — sprawdzony");
  if (data.socials.instagram === "approved") chips.push("Instagram — sprawdzony");
  if (data.socials.facebook === "approved") chips.push("Facebook — sprawdzony");
  return chips;
}

/** Only positive or selected declarations, as short tags. */
export function passportDeclarationTags(data: Pick<PassportData, "declarations">): string[] {
  const d = data.declarations;
  const tags: string[] = [];
  if (d.occasionalLease) tags.push("Zgoda na najem okazjonalny");
  if (d.deposit) tags.push("Akceptuje kaucję (min. 1 miesiąc)");
  if (d.insurance) tags.push("OC najemcy — posiada lub wykupi");
  if (d.guarantor) tags.push("Może wskazać poręczyciela");
  if (d.petsKind === "none") tags.push("Bez zwierząt");
  if (d.petsKind === "has") tags.push(d.petsDetails ? `Zwierzęta: ${d.petsDetails}` : "Ma zwierzęta");
  if (d.smoking) tags.push(SMOKING_LABELS[d.smoking]);
  if (d.household) tags.push(`Gospodarstwo: ${HOUSEHOLD_LABELS[d.household].toLowerCase()}`);
  if (d.workMode) tags.push(`Praca: ${WORK_MODE_LABELS[d.workMode].toLowerCase()}`);
  if (d.student) tags.push("Status studenta");
  if (d.incomeSource) tags.push(d.incomeSource === "rodzina" ? "Wsparcie rodziny" : `Dochód: ${INCOME_SOURCE_LABELS[d.incomeSource].toLowerCase().replace("prowadzę ", "")}`);
  return tags;
}

export const PASSPORT_EXTERNAL_NOTE = "Deklaracja kontaktu z byłym wynajmującym w celu otrzymania referencji";
export const PASSPORT_DISCLAIMER = "Najmy poza portalem i deklaracje pochodzą od najemcy; StaySafe ich nie weryfikuje.";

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
