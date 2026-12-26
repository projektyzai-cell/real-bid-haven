import { describe, expect, test } from "bun:test";
import {
  computePassportScore, scoreGroupTotals, scoreWeightsTotal, scoreConfigErrors, DEFAULT_SCORE_WEIGHTS, DEFAULT_SCORE_PARAMS, type ScoreInput,
} from "../src/lib/trust-score";
import { passportFromView, passportSocialChips, passportDeclarationTags } from "../src/lib/passport-presentation";

const empty: ScoreInput = {
  hasPhoto: false, hasBio: false, completedLeases: 0, avgLeaseDays: null, delayReports: 0, avgRating: null,
  externalLeases: 0, linkedinApproved: false, instagramApproved: false, facebookApproved: false,
  occasionalLease: false, deposit: false, insurance: false, guarantor: false, smoking: null, student: false, incomeSource: null,
};
const full: ScoreInput = {
  hasPhoto: true, hasBio: true, completedLeases: 3, avgLeaseDays: 365, delayReports: 0, avgRating: 9.2,
  externalLeases: 2, linkedinApproved: true, instagramApproved: true, facebookApproved: true,
  occasionalLease: true, deposit: true, insurance: true, guarantor: true, smoking: "non_smoker", student: true, incomeSource: "uop",
};
const earned = (input: ScoreInput, code: string) => computePassportScore(input).lines.find((line) => line.code === code)?.earned;

describe("100-point passport score", () => {
  test("admin can redistribute 100 points and the engine uses the new weights", () => {
    const weights = { ...DEFAULT_SCORE_WEIGHTS, "H-03": 4, "H-04": 1 };
    expect(scoreConfigErrors(weights, DEFAULT_SCORE_PARAMS)).toEqual([]);
    expect(computePassportScore({ ...empty, hasPhoto: true }, weights).total).toBe(4);
    expect(computePassportScore(full, weights).total).toBe(100);
  });
  test("admin thresholds change the awarded points", () => {
    const params = { ...DEFAULT_SCORE_PARAMS, firstLeasePoints: 6, minAvgLeaseDays: 365, ratingThreshold: 9, externalSinglePoints: 2 };
    expect(scoreConfigErrors(DEFAULT_SCORE_WEIGHTS, params)).toEqual([]);
    const score = computePassportScore({ ...empty, completedLeases: 1, avgLeaseDays: 180, avgRating: 8, externalLeases: 1 }, DEFAULT_SCORE_WEIGHTS, params);
    expect(score.lines.find((line) => line.code === "B1-01")?.earned).toBe(6);
    expect(score.lines.find((line) => line.code === "B1-02")?.earned).toBe(0);
    expect(score.lines.find((line) => line.code === "B1-04")?.earned).toBe(0);
    expect(score.lines.find((line) => line.code === "B1-05")?.earned).toBe(2);
  });
  test("rejects a total other than 100", () => {
    expect(scoreConfigErrors({ ...DEFAULT_SCORE_WEIGHTS, "H-03": 3 }, DEFAULT_SCORE_PARAMS)).toContain("Suma wag musi wynosić dokładnie 100 pkt.");
  });
  test("informational fields cannot consume scoring weights", () => {
    expect(scoreConfigErrors({ ...DEFAULT_SCORE_WEIGHTS, "H-01": 2, "H-03": 0 }, DEFAULT_SCORE_PARAMS)).toContain("Pola informacyjne pozostają bez punktów.");
  });
  test("rejects missing criteria rather than silently replacing them with defaults", () => {
    const { "H-03": _photo, ...incomplete } = DEFAULT_SCORE_WEIGHTS;
    expect(scoreConfigErrors(incomplete, DEFAULT_SCORE_PARAMS)).toContain("Podaj wagi wszystkich kryteriów punktacji.");
  });
  test("partial awards cannot exceed the corresponding weight", () => {
    expect(scoreConfigErrors(DEFAULT_SCORE_WEIGHTS, { ...DEFAULT_SCORE_PARAMS, firstLeasePoints: 16 })).toContain("Punkty za pierwszą umowę nie mogą przekraczać wagi liczby umów.");
    expect(scoreConfigErrors(DEFAULT_SCORE_WEIGHTS, { ...DEFAULT_SCORE_PARAMS, externalSinglePoints: 7 })).toContain("Punkty za jeden najem poza portalem nie mogą przekraczać wagi najmów poza portalem.");
  });
  test("weights add up to 5 + 53 + 16 + 26 = 100", () => {
    expect(scoreGroupTotals(DEFAULT_SCORE_WEIGHTS)).toEqual({ header: 5, history: 53, social: 16, declarations: 26 });
    expect(scoreWeightsTotal(DEFAULT_SCORE_WEIGHTS)).toBe(100);
  });
  test("a complete profile earns 100 and an empty one 0", () => {
    expect(computePassportScore(full).total).toBe(100);
    expect(computePassportScore(empty).total).toBe(0);
  });
  test("one StaySafe lease earns 9 points, two or more 15", () => {
    expect(earned({ ...empty, completedLeases: 1 }, "B1-01")).toBe(9);
    expect(earned({ ...empty, completedLeases: 2 }, "B1-01")).toBe(15);
    expect(earned({ ...empty, completedLeases: 5 }, "B1-01")).toBe(15);
    expect(earned(empty, "B1-01")).toBe(0);
  });
  test("contract length earns 5 points from an average of 180 days", () => {
    expect(earned({ ...full, avgLeaseDays: 180 }, "B1-02")).toBe(5);
    expect(earned({ ...full, avgLeaseDays: 179 }, "B1-02")).toBe(0);
  });
  test("punctuality points need at least one StaySafe lease", () => {
    expect(earned(empty, "B1-03")).toBe(0);
    expect(earned({ ...empty, completedLeases: 1 }, "B1-03")).toBe(15);
  });
  test("photo gives 2 points and bio 3", () => {
    expect(earned({ ...empty, hasPhoto: true }, "H-03")).toBe(2);
    expect(earned({ ...empty, hasBio: true }, "H-04")).toBe(3);
  });
  test("average rating earns 12 points only above 7", () => {
    expect(earned({ ...full, avgRating: 7.01 }, "B1-04")).toBe(12);
    expect(earned({ ...full, avgRating: 7 }, "B1-04")).toBe(0);
    expect(earned({ ...full, avgRating: null }, "B1-04")).toBe(0);
  });
  test("one declared external lease earns 5 points, more than one 6", () => {
    expect(earned({ ...empty, externalLeases: 1 }, "B1-05")).toBe(5);
    expect(earned({ ...empty, externalLeases: 2 }, "B1-05")).toBe(6);
    expect(earned({ ...empty, externalLeases: 0 }, "B1-05")).toBe(0);
  });
  test("a late-payment report removes the 15 punctuality points", () => {
    expect(earned(full, "B1-03")).toBe(15);
    expect(earned({ ...full, delayReports: 1 }, "B1-03")).toBe(0);
  });
  test("social profiles are binary: LinkedIn 8, Instagram 4, Facebook 4", () => {
    const score = computePassportScore({ ...empty, linkedinApproved: true, instagramApproved: true, facebookApproved: true });
    expect(score.groups.social).toEqual({ earned: 16, max: 16 });
    expect(earned({ ...empty, linkedinApproved: true }, "B2-01")).toBe(8);
  });
  test("a student supported by family is not penalised", () => {
    expect(earned({ ...empty, student: true, incomeSource: "rodzina" }, "B3-10")).toBe(5);
    expect(earned({ ...empty, student: true, incomeSource: "rodzina" }, "B3-09")).toBe(2);
    expect(earned({ ...empty, student: false, incomeSource: "rodzina" }, "B3-10")).toBe(0);
    expect(earned({ ...empty, incomeSource: "zlecenie" }, "B3-10")).toBe(5);
  });
  test("pets, household and work mode never change the score", () => {
    expect(computePassportScore(full).groups.declarations).toEqual({ earned: 26, max: 26 });
  });
});

describe("rendered passport", () => {
  const view = {
    display_name: "Anna", first_name: "Anna", last_name: "Nowak", serial: "SS-CB02FE11", score: 71,
    socials: { linkedin: "approved", instagram: "pending", facebook: null },
    declarations: { occasional_lease: true, deposit: false, pets_kind: "none", smoking: "non_smoker", student: false, income_source: "uop" },
  };
  test("shows status text for approved profiles only, never a link", () => {
    expect(passportSocialChips(passportFromView(view))).toEqual(["LinkedIn — sprawdzony"]);
    expect(JSON.stringify(passportFromView({ ...view, linkedin_url: "https://linkedin.com/in/anna" }))).not.toContain("linkedin.com");
  });
  test("lists only selected declarations", () => {
    const tags = passportDeclarationTags(passportFromView(view));
    expect(tags).toContain("Zgoda na najem okazjonalny");
    expect(tags.some((tag) => tag.includes("kaucj"))).toBe(false);
    expect(tags).not.toContain("Status studenta");
  });
  test("identity name is supplied only to the owner view", () => {
    expect(passportFromView(view).firstName).toBeUndefined();
    expect(passportFromView(view, { showIdentityName: true }).lastName).toBe("Nowak");
  });
});
