// StaySafe passport score: the 100-point declarative + internal-history model.
// Pure functions shared by the application form preview, the server-side
// recalculation and the admin audit view.

export type ScoreGroup = "header" | "history" | "social" | "declarations";

export const SCORE_GROUPS: { id: ScoreGroup; label: string }[] = [
  { id: "header", label: "Nagłówek i profil" },
  { id: "history", label: "Belka 1: Historia w StaySafe" },
  { id: "social", label: "Belka 2: Sprawdzone profile social" },
  { id: "declarations", label: "Belka 3: Deklaracje Smart Match" },
];

export const SCORE_ITEMS = [
  { code: "H-01", group: "header", label: "Imię i nazwisko", points: 0 },
  { code: "H-02", group: "header", label: "Lokalizacje (obecna + historyczne)", points: 0 },
  { code: "H-03", group: "header", label: "Zdjęcie profilowe", points: 2 },
  { code: "H-04", group: "header", label: "Kilka słów o sobie (bio)", points: 3 },
  { code: "B1-01", group: "history", label: "Liczba zawartych umów w systemie", points: 15 },
  { code: "B1-02", group: "history", label: "Średnia długość umów (w dniach)", points: 5 },
  { code: "B1-03", group: "history", label: "Zgłoszenia nieterminowości", points: 15 },
  { code: "B1-04", group: "history", label: "Średnia ocen po zakończeniu najmu", points: 12 },
  { code: "B1-05", group: "history", label: "Zadeklarowane najmy poza portalem", points: 6 },
  { code: "B2-01", group: "social", label: "LinkedIn", points: 8 },
  { code: "B2-02", group: "social", label: "Instagram", points: 4 },
  { code: "B2-03", group: "social", label: "Facebook", points: 4 },
  { code: "B3-01", group: "declarations", label: "Zgoda na najem okazjonalny", points: 5 },
  { code: "B3-02", group: "declarations", label: "Akceptacja wpłaty kaucji", points: 5 },
  { code: "B3-03", group: "declarations", label: "Gotowość do OC najemcy", points: 4 },
  { code: "B3-04", group: "declarations", label: "Deklaracja poręczyciela", points: 3 },
  { code: "B3-05", group: "declarations", label: "Zwierzęta", points: 0 },
  { code: "B3-06", group: "declarations", label: "Palenie", points: 2 },
  { code: "B3-07", group: "declarations", label: "Skład gospodarstwa", points: 0 },
  { code: "B3-08", group: "declarations", label: "Tryb pracy", points: 0 },
  { code: "B3-09", group: "declarations", label: "Status studenta", points: 2 },
  { code: "B3-10", group: "declarations", label: "Źródło dochodu / wsparcia", points: 5 },
] as const satisfies readonly { code: string; group: ScoreGroup; label: string; points: number }[];

export type ScoreCode = (typeof SCORE_ITEMS)[number]["code"];
export type ScoreWeights = Record<ScoreCode, number>;

/** Thresholds the specification leaves to the business; editable in the admin panel. */
export type ScoreParams = {
  /** B1-04 is awarded only when the average rating is strictly above this (1–10 scale). */
  ratingThreshold: number;
  /** B1-02 is awarded when the average contract length reaches this many days. */
  minAvgLeaseDays: number;
  /** B1-05 with exactly one declared external lease; more than one earns the full weight. */
  externalSinglePoints: number;
  /** B1-01 with exactly one StaySafe lease; two or more earn the full weight. */
  firstLeasePoints: number;
};

export const SCORE_TOTAL = 100;

export const DEFAULT_SCORE_WEIGHTS = Object.fromEntries(
  SCORE_ITEMS.map((item) => [item.code, item.points]),
) as ScoreWeights;

export const DEFAULT_SCORE_PARAMS: ScoreParams = {
  ratingThreshold: 7,
  minAvgLeaseDays: 180,
  externalSinglePoints: 5,
  firstLeasePoints: 9,
};

export type IncomeSource = "uop" | "zlecenie" | "dzielo" | "dzialalnosc" | "rodzina";

export type ScoreInput = {
  hasPhoto: boolean;
  hasBio: boolean;
  completedLeases: number;
  avgLeaseDays: number | null;
  delayReports: number;
  avgRating: number | null;
  externalLeases: number;
  linkedinApproved: boolean;
  instagramApproved: boolean;
  facebookApproved: boolean;
  occasionalLease: boolean;
  deposit: boolean;
  insurance: boolean;
  guarantor: boolean;
  smoking: string | null;
  student: boolean;
  incomeSource: string | null;
};

export type ScoreLine = {
  code: ScoreCode;
  group: ScoreGroup;
  label: string;
  max: number;
  earned: number;
  /** Plain-language reason, shown in the admin audit view. */
  reason: string;
};

export type ScoreResult = {
  lines: ScoreLine[];
  groups: Record<ScoreGroup, { earned: number; max: number }>;
  total: number;
};

function num(value: unknown, fallback: number): number {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** Reads stored weights, falling back to the specification for anything missing or invalid. */
export function normalizeScoreConfig(raw: unknown): { weights: ScoreWeights; params: ScoreParams } {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const items = source["items"] && typeof source["items"] === "object" ? (source["items"] as Record<string, unknown>) : {};
  const params = source["params"] && typeof source["params"] === "object" ? (source["params"] as Record<string, unknown>) : {};
  const weights = { ...DEFAULT_SCORE_WEIGHTS };
  for (const item of SCORE_ITEMS) weights[item.code] = num(items[item.code], item.points);
  return {
    weights,
    params: {
      ratingThreshold: num(params["ratingThreshold"], DEFAULT_SCORE_PARAMS.ratingThreshold),
      minAvgLeaseDays: num(params["minAvgLeaseDays"], DEFAULT_SCORE_PARAMS.minAvgLeaseDays),
      externalSinglePoints: num(params["externalSinglePoints"], DEFAULT_SCORE_PARAMS.externalSinglePoints),
      firstLeasePoints: num(params["firstLeasePoints"], DEFAULT_SCORE_PARAMS.firstLeasePoints),
    },
  };
}

export function scoreGroupTotals(weights: ScoreWeights): Record<ScoreGroup, number> {
  const totals: Record<ScoreGroup, number> = { header: 0, history: 0, social: 0, declarations: 0 };
  for (const item of SCORE_ITEMS) totals[item.group] += weights[item.code];
  return totals;
}

export function scoreWeightsTotal(weights: ScoreWeights): number {
  const totals = scoreGroupTotals(weights);
  return Math.round((totals.header + totals.history + totals.social + totals.declarations) * 100) / 100;
}

/** Shared by the editor and the server: informational facts cannot earn points. */
export function scoreConfigErrors(items: Record<string, number>, params: ScoreParams): string[] {
  const errors: string[] = [];
  if (Object.keys(items).length !== SCORE_ITEMS.length || SCORE_ITEMS.some((item) => !(item.code in items))) {
    errors.push("Podaj wagi wszystkich kryteriów punktacji.");
  }
  if (Object.values(items).some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
    errors.push("Każda waga musi mieścić się w przedziale od 0 do 100 pkt.");
  }
  if (SCORE_ITEMS.some((item) => item.points === 0 && items[item.code] !== 0)) {
    errors.push("Pola informacyjne pozostają bez punktów.");
  }
  if (SCORE_ITEMS.reduce((sum, item) => sum + (items[item.code] ?? 0), 0) !== SCORE_TOTAL) {
    errors.push("Suma wag musi wynosić dokładnie 100 pkt.");
  }
  if (!Number.isFinite(params.ratingThreshold) || params.ratingThreshold < 1 || params.ratingThreshold > 10) {
    errors.push("Próg średniej ocen musi mieścić się w przedziale od 1 do 10.");
  }
  if (!Number.isFinite(params.minAvgLeaseDays) || params.minAvgLeaseDays < 0 || params.minAvgLeaseDays > 3650) {
    errors.push("Próg długości umów musi mieścić się w przedziale od 0 do 3650 dni.");
  }
  if (!Number.isFinite(params.firstLeasePoints) || params.firstLeasePoints < 0 || params.firstLeasePoints > (items["B1-01"] ?? 0)) {
    errors.push("Punkty za pierwszą umowę nie mogą przekraczać wagi liczby umów.");
  }
  if (!Number.isFinite(params.externalSinglePoints) || params.externalSinglePoints < 0 || params.externalSinglePoints > (items["B1-05"] ?? 0)) {
    errors.push("Punkty za jeden najem poza portalem nie mogą przekraczać wagi najmów poza portalem.");
  }
  return errors;
}

const EMPLOYMENT_SOURCES = ["uop", "zlecenie", "dzielo", "dzialalnosc"];

export function computePassportScore(
  input: ScoreInput,
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS,
  params: ScoreParams = DEFAULT_SCORE_PARAMS,
): ScoreResult {
  const hasLease = input.completedLeases >= 1;
  const days = input.avgLeaseDays;
  const rating = input.avgRating;

  // [share of the weight earned, reason]
  const rules: Record<ScoreCode, [number, string]> = {
    "H-01": [0, "Informacyjne — bez punktów"],
    "H-02": [0, "Informacyjne — bez punktów"],
    "H-03": [input.hasPhoto ? 1 : 0, input.hasPhoto ? "Zdjęcie dodane" : "Brak zdjęcia"],
    "H-04": [input.hasBio ? 1 : 0, input.hasBio ? "Opis uzupełniony" : "Brak opisu"],
    "B1-01": [
      input.completedLeases >= 2 ? 1 : hasLease && weights["B1-01"] > 0
        ? Math.min(1, params.firstLeasePoints / weights["B1-01"]) : 0,
      `Zawarte umowy w StaySafe: ${input.completedLeases} (1 umowa: ${params.firstLeasePoints} pkt, od 2: pełna waga)`,
    ],
    "B1-02": [
      hasLease && days !== null && days >= params.minAvgLeaseDays ? 1 : 0,
      days === null ? "Brak umów z datami" : `Średnio ${days} dni (próg: ${params.minAvgLeaseDays} dni)`,
    ],
    "B1-03": [
      hasLease && input.delayReports === 0 ? 1 : 0,
      !hasLease ? "Brak umów w StaySafe — punkty po pierwszej umowie" : `Zgłoszenia: ${input.delayReports}`,
    ],
    "B1-04": [
      rating !== null && rating > params.ratingThreshold ? 1 : 0,
      rating === null ? "Brak ocen" : `Średnia ${rating} / 10 (próg: powyżej ${params.ratingThreshold})`,
    ],
    "B1-05": [
      input.externalLeases > 1 ? 1 : input.externalLeases === 1 && weights["B1-05"] > 0
        ? Math.min(1, params.externalSinglePoints / weights["B1-05"]) : 0,
      `Zadeklarowane najmy: ${input.externalLeases}`,
    ],
    "B2-01": [input.linkedinApproved ? 1 : 0, input.linkedinApproved ? "Zatwierdzony przez zespół" : "Niezatwierdzony"],
    "B2-02": [input.instagramApproved ? 1 : 0, input.instagramApproved ? "Zatwierdzony przez zespół" : "Niezatwierdzony"],
    "B2-03": [input.facebookApproved ? 1 : 0, input.facebookApproved ? "Zatwierdzony przez zespół" : "Niezatwierdzony"],
    "B3-01": [input.occasionalLease ? 1 : 0, input.occasionalLease ? "Zadeklarowano" : "Brak deklaracji"],
    "B3-02": [input.deposit ? 1 : 0, input.deposit ? "Zadeklarowano" : "Brak deklaracji"],
    "B3-03": [input.insurance ? 1 : 0, input.insurance ? "Zadeklarowano" : "Brak deklaracji"],
    "B3-04": [input.guarantor ? 1 : 0, input.guarantor ? "Zadeklarowano" : "Brak deklaracji"],
    "B3-05": [0, "Filtr Smart Match — bez punktów"],
    "B3-06": [input.smoking ? 1 : 0, input.smoking ? "Niepalący lub pali na zewnątrz" : "Brak deklaracji"],
    "B3-07": [0, "Filtr Smart Match — bez punktów"],
    "B3-08": [0, "Filtr Smart Match — bez punktów"],
    "B3-09": [input.student ? 1 : 0, input.student ? "Status studenta" : "Nie dotyczy"],
    "B3-10": (() => {
      const source = input.incomeSource;
      if (source && EMPLOYMENT_SOURCES.includes(source)) return [1, "Dochód z pracy lub działalności"];
      if (source === "rodzina") {
        return input.student
          ? [1, "Student ze wsparciem rodziny — bez obniżenia punktów"]
          : [0, "Wsparcie rodziny bez statusu studenta"];
      }
      return [0, "Brak deklaracji"];
    })(),
  };

  const groups: ScoreResult["groups"] = {
    header: { earned: 0, max: 0 }, history: { earned: 0, max: 0 },
    social: { earned: 0, max: 0 }, declarations: { earned: 0, max: 0 },
  };
  const lines = SCORE_ITEMS.map((item): ScoreLine => {
    const max = weights[item.code];
    const [share, reason] = rules[item.code];
    const earned = Math.round(max * share * 100) / 100;
    groups[item.group].earned += earned;
    groups[item.group].max += max;
    return { code: item.code, group: item.group, label: item.label, max, earned, reason };
  });
  const raw = lines.reduce((sum, line) => sum + line.earned, 0);
  return { lines, groups, total: Math.max(0, Math.min(SCORE_TOTAL, Math.round(raw))) };
}
