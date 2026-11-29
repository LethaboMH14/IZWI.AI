import { describe, expect, it } from "vitest";
import type { Connector } from "@/lib/platform";
import { judge, type System } from "./status";

const ffmpeg: Connector = { group: "Edit", name: "FFmpeg", does: "Render", licence: "LGPL", state: "next", wired: "ffmpeg" };
const speech: Connector = { group: "Hear", name: "Speech endpoint", does: "Transcribe", licence: "Provider terms", state: "next", wired: "asr_endpoint" };
const system: System = { worker: { online: false, seenAgoMs: null, info: null }, files: { whisper: false, whisperModel: false, captionFont: false }, queue: {} };

describe("extension diagnostics", () => {
  it("does not claim an unobserved worker is working", () => {
    expect(judge(ffmpeg, undefined, undefined)).toMatchObject({ cls: "s-off", text: "Checking…" });
  });

  it("explains when an offline worker prevents a check", () => {
    expect(judge(ffmpeg, system, undefined)).toMatchObject({ cls: "s-off", text: "Not detected", why: "The worker is offline, so this cannot be checked." });
  });

  it("distinguishes a failed provider test from a missing provider", () => {
    expect(judge(speech, undefined, [])).toMatchObject({ cls: "s-draft", text: "Ready to connect" });
    expect(judge(speech, undefined, [{ id: "fixture", kind: "asr_endpoint", label: "Generated fixture", lastTestOk: false }])).toMatchObject({ cls: "s-blocked", text: "Test failed" });
  });
});
