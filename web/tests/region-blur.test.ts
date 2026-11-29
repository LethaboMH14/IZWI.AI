// Creator-drawn region blur preview: filter string, rectangle validation, the flag, and a real ffmpeg run.
import "./helpers/testdb";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { call } from "./helpers/api";
import { BLUR_PREVIEW_MAX_SEC, makeRegionBlurPreview, normalizeBlurRect, regionBlurFilter, regionBlurPreviewArgs } from "../src/server/render";
import { regionBlurEnabled } from "../src/server/flags";

vi.mock("../src/server/auth", () => ({ auth: { api: { getSession: async () => null } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

describe("region blur filter", () => {
  it("splits, crops by fractions, blurs and overlays back", () => {
    const f = regionBlurFilter({ x: 0.1, y: 0.2, w: 0.3, h: 0.25 });
    expect(f).toContain("split=2[base][reg]");
    expect(f).toContain("iw*0.3");
    expect(f).toContain("ih*0.25");
    expect(f).toContain("iw*0.1");
    expect(f).toContain("ih*0.2");
    expect(f).toContain("gblur=");
    expect(f).toContain("[base][blur]overlay=");
    expect(f.endsWith("[v]")).toBe(true);
  });
  it("clamps rectangles into the frame", () => {
    expect(normalizeBlurRect({ x: 0.9, y: -1, w: 0.5, h: 0.2 })).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.2 });
    expect(normalizeBlurRect({ x: 0, y: 0, w: 4, h: 4 })).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });
  it("rejects tiny or non-numeric rectangles", () => {
    expect(normalizeBlurRect({ x: 0.1, y: 0.1, w: 0.01, h: 0.5 })).toBeNull();
    expect(normalizeBlurRect({ x: 0.1, y: 0.1, w: 0.5, h: 0 })).toBeNull();
    expect(normalizeBlurRect({ x: NaN, y: 0, w: 0.5, h: 0.5 })).toBeNull();
    expect(normalizeBlurRect(null)).toBeNull();
    expect(() => regionBlurFilter({ x: 0, y: 0, w: 0.01, h: 0.5 })).toThrow(/at least 5%/);
  });
  it("caps preview length and never offers audio", () => {
    const a = regionBlurPreviewArgs({ src: "in.mp4", out: "o.mp4", rect: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 }, atSec: 1, durSec: 60 });
    expect(a[a.indexOf("-t") + 1]).toBe(BLUR_PREVIEW_MAX_SEC.toFixed(3));
    expect(a).toContain("-an");
  });
});

describe("region blur flag and route", () => {
  afterEach(() => { delete process.env.IZWI_FLAG_REGION_BLUR; });
  it("is off unless the flag is exactly 1", () => {
    expect(regionBlurEnabled()).toBe(false);
    process.env.IZWI_FLAG_REGION_BLUR = "true"; expect(regionBlurEnabled()).toBe(false);
    process.env.IZWI_FLAG_REGION_BLUR = "1"; expect(regionBlurEnabled()).toBe(true);
  });
  it("answers 404 for GET and POST while off, before any auth", async () => {
    const route = await import("../src/app/api/projects/[id]/blur-preview/route");
    const params = { id: "prj_a" };
    expect((await call(route.GET, "GET", "/api/projects/prj_a/blur-preview", { params })).status).toBe(404);
    expect((await call(route.POST, "POST", "/api/projects/prj_a/blur-preview", { params, json: { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, at: 0 } })).status).toBe(404);
  });
});

describe.skipIf(!hasFfmpeg)("region blur ffmpeg run", () => {
  it("writes an MP4 preview and a JPEG still from a generated test video", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "izwi-blur-"));
    const src = path.join(dir, "in.mp4");
    const gen = spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=15:duration=2", "-pix_fmt", "yuv420p", src]);
    expect(gen.status).toBe(0);
    const rect = { x: 0.1, y: 0.1, w: 0.06, h: 0.06 }; // deliberately small
    const out = path.join(dir, "prev.mp4");
    await makeRegionBlurPreview({ src, out, rect, atSec: 0.5, durSec: 1 });
    expect(existsSync(out) && statSync(out).size > 1000).toBe(true);
    const still = path.join(dir, "prev.jpg");
    await makeRegionBlurPreview({ src, out: still, rect: { x: 0.3, y: 0.3, w: 0.4, h: 0.4 }, atSec: 0, still: true });
    expect(statSync(still).size).toBeGreaterThan(500);
  }, 60_000);
});
