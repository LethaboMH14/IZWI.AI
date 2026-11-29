import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(fileURLToPath(new URL("./ProtectTab.tsx", import.meta.url)), "utf8");

describe("Protect rights review", () => {
  it("summarizes only the server-provided declaration and clip gate states", () => {
    expect(source).toContain("const heldClips = clips.filter((c) => !c.gate.ok)");
    expect(source).toContain("const clearClips = clips.length - heldClips.length");
    expect(source).toContain('!g.declaration && <li><span>Creator declaration missing</span>');
    expect(source).toContain("g.waiting.map((w) =>");
    expect(source).toContain("state.declaration ? \"Recorded\" : \"Not recorded\"");
  });

  it("offers in-place navigation to the exact blocker and original media time", () => {
    expect(source).toContain('href={`#pr-person-${w.personId}`}');
    expect(source).toContain('document.getElementById("pr-decl")?.scrollIntoView');
    expect(source).toContain("player.currentTime = startMs / 1000");
    expect(source).toContain("onClick={() => playFrom(c.startMs)}");
    expect(source).toContain("src={media(state.source.id)}");
  });

  it("keeps consent status unknown-safe and mutation-only", () => {
    expect(source).toContain("consentScope(c.scope).label");
    expect(source).toContain('`consent status: ${w.status}`');
    expect(source).toContain('"POST", `/api/projects/${projectId}/consent`');
    expect(source).not.toContain('status: "granted"');
    expect(source).not.toContain("g.waiting.length === 0 ?");
  });

  it("keeps no-clip, no-person and unsupported-preview guidance visible", () => {
    expect(source).toContain("No clips to check yet");
    expect(source).toContain("No one added yet");
    expect(source).toContain("This file type cannot be previewed here");
    expect(source).toContain("<Err error={error} />");
  });
});
