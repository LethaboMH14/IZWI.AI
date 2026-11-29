import { describe, expect, it } from "vitest";
import { SETSWANA_PRESET, SETSWANA_PRESET_GLOSS } from "../src/lib/presets";

describe("Setswana preset", () => {
  it("keeps the exact sentence and an English gloss", () => {
    expect(SETSWANA_PRESET).toBe("Rulaganya dibidio tsotlhe, sega dikarolo tse di botlhokwa, tsenya ditlhaloso, o bo o di fetolele mo dipuong tse dingwe.");
    expect(SETSWANA_PRESET_GLOSS).toContain("translate them into other languages");
  });
});
