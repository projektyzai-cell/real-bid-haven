import { describe, expect, test } from "bun:test";
import { orderCitySlugs, shuffleCitySlugs } from "../src/lib/city-offers";

describe("city card ordering", () => {
  test("sorts available offers descending without forcing Warsaw first", () => {
    expect(orderCitySlugs(
      ["warszawa", "krakow", "lodz", "gdansk"],
      { warszawa: 1, krakow: 8, lodz: 3, gdansk: 0 },
      ["gdansk", "lodz", "warszawa", "krakow"],
    )).toEqual(["krakow", "lodz", "warszawa", "gdansk"]);
  });

  test("places empty cities after all available cities in shuffled order", () => {
    expect(orderCitySlugs(
      ["warszawa", "krakow", "lodz", "gdansk"],
      { krakow: 2, lodz: 0, gdansk: 0 },
      ["gdansk", "warszawa", "lodz", "krakow"],
    )).toEqual(["krakow", "gdansk", "warszawa", "lodz"]);
  });

  test("shuffles all empty cities without dropping or repeating any", () => {
    const slugs = ["warszawa", "krakow", "lodz", "gdansk"];
    const shuffled = shuffleCitySlugs(slugs, () => 0);
    expect(shuffled).toEqual(["krakow", "lodz", "gdansk", "warszawa"]);
    expect(orderCitySlugs(slugs, {}, shuffled)).toEqual(shuffled);
    expect(slugs).toEqual(["warszawa", "krakow", "lodz", "gdansk"]);
  });
});