import { describe, expect, it } from "vitest";
import { summarizeProjectActivity } from "./summary";

describe("summarizeProjectActivity", () => {
  it("returns honest zeroes for a new workspace", () => {
    expect(summarizeProjectActivity([])).toEqual({ projects: 0, keptClips: 0, readyRenders: 0 });
  });

  it("adds only the recorded project counts", () => {
    expect(summarizeProjectActivity([
      { counts: { kept: 2, ready: 1 } },
      { counts: { kept: 0, ready: 3 } },
    ])).toEqual({ projects: 2, keptClips: 2, readyRenders: 4 });
  });
});
