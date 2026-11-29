import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(fileURLToPath(new URL("./PublishTab.tsx", import.meta.url)), "utf8");

describe("publish output inspector", () => {
  it("maps each real output state to an honest readiness message", () => {
    expect(source).toContain('if (status === "ready" && hasAsset) return { label: "Ready to use"');
    expect(source).toContain('if (status === "queued") return { label: "In the queue"');
    expect(source).toContain('if (status === "blocked") return { label: "Waiting on rights"');
    expect(source).toContain('if (status === "failed") return { label: "Needs attention"');
    expect(source).toContain('return { label: "Preparing render"');
  });

  it("previews and downloads the ready output asset itself", () => {
    expect(source).toContain('<video src={media(o.asset.id)} controls preload="metadata"');
    expect(source).toContain('href={media(o.asset.id, "?download")}');
    expect(source).toContain("Export preview");
  });

  it("shows the real rights blockers for a held output", () => {
    expect(source).toContain("clip.gate.declaration");
    expect(source).toContain("clip.gate.waiting.map");
    expect(source).toContain("Review in Protect");
    expect(source).toContain('go("protect")');
  });

  it("uses the existing server retry action for render and package jobs", () => {
    expect(source).toContain('`/api/items/job/${job!.id}`');
    expect(source).toContain('`/api/items/job/${retryPackage.id}`');
    expect(source).toContain('{ action: "retry" }');
  });
});
