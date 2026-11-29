import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../../lib/languages";
import { filterLanguages } from "./localise-language";

describe("filterLanguages", () => {
  it("searches by language name, code, and region without changing order", () => {
    expect(filterLanguages(LANGUAGES, "zulu").map((x) => x.code)).toEqual(["zu"]);
    expect(filterLanguages(LANGUAGES, "xh").map((x) => x.name)).toEqual(["isiXhosa"]);
    expect(filterLanguages(LANGUAGES, "South Africa").length).toBeGreaterThan(1);
  });

  it("returns the catalogue for an empty query and an empty result for no match", () => {
    expect(filterLanguages(LANGUAGES, "  ")).toHaveLength(LANGUAGES.length);
    expect(filterLanguages(LANGUAGES, "not-a-language")).toEqual([]);
  });
});
