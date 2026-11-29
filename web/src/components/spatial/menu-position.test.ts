import { describe, expect, it } from "vitest";
import { clampMenuPosition } from "./menu-position";

describe("clampMenuPosition", () => {
  it("keeps a menu inside the viewport using its measured dimensions", () => {
    expect(clampMenuPosition(970, 760, 240, 180, 1024, 768)).toEqual({ x: 776, y: 580 });
  });

  it("keeps a menu at the inset when it opens beyond the right or bottom edge", () => {
    expect(clampMenuPosition(1200, 1000, 300, 300, 400, 300)).toEqual({ x: 92, y: 8 });
  });
});
