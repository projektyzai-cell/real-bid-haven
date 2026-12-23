import { describe, expect, test } from "bun:test";
import {
  computePassportScore, scoreGroupTotals, scoreWeightsTotal, DEFAULT_SCORE_WEIGHTS, type ScoreInput,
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
