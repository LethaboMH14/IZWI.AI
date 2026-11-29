import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  probe: vi.fn(),
  ffmpeg: vi.fn<(args: string[]) => Promise<void>>(async () => {}),
  whisper: vi.fn(async () => ({ segments: [{ text: " Trim the" }, { text: "opening " }] })),
  localCopy: vi.fn(),
  removeObject: vi.fn(async () => {}),
}));
vi.mock("../src/server/media", () => ({ probe: m.probe, ffmpeg: m.ffmpeg, whisper: m.whisper }));
vi.mock("../src/server/storage", () => ({ localCopy: m.localCopy, removeObject: m.removeObject }));

import { transcribeVoiceJob } from "../src/server/voice";
import type { JobCtx } from "../src/server/pipeline";

const ctx = (key: unknown, id = "job_v1"): JobCtx => ({
  job: { id, workspace_id: "org_v", project_id: "prj_v" } as JobCtx["job"],
  input: { key },
  beat: () => {},
  signal: new AbortController().signal,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.probe.mockResolvedValue({ hasAudio: true, durationMs: 4000 });
  m.localCopy.mockImplementation(async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "izwi-voice-test-"));
    const file = path.join(dir, "audio.upload");
    writeFileSync(file, "x");
    return file;
  });
});

describe("assistant voice notes", () => {
  it("refuses keys outside this job's own project or upload folder", async () => {
    for (const key of [42, "org_other/prj_v/voice-1.webm", "org_v/prj_v/../secret/voice-1.webm", "org_v/prj_v/source.mp4", "tmp/assistant-voice/another_job/audio.upload"]) {
      await expect(transcribeVoiceJob(ctx(key))).rejects.toThrow("Voice job input is invalid.");
    }
    expect(m.localCopy).not.toHaveBeenCalled();
    expect(m.removeObject).not.toHaveBeenCalled();
  });

  it("transcribes a hosted voice note, joins the segments and deletes the upload", async () => {
    const out = await transcribeVoiceJob(ctx("org_v/prj_v/voice-1.webm"));
    expect(out).toEqual({ text: "Trim the opening" });
    expect(m.ffmpeg).toHaveBeenCalledOnce();
    expect(m.ffmpeg.mock.calls[0][0]).toEqual(expect.arrayContaining(["-ar", "16000", "-ac", "1"]));
    expect(m.removeObject).toHaveBeenCalledWith("org_v/prj_v/voice-1.webm");
  });

  it("refuses files with no audio and notes over 60 seconds, still deleting the upload", async () => {
    m.probe.mockResolvedValueOnce({ hasAudio: false, durationMs: 4000 });
    await expect(transcribeVoiceJob(ctx("org_v/prj_v/voice-2.webm"))).rejects.toThrow(/60 seconds/);
    m.probe.mockResolvedValueOnce({ hasAudio: true, durationMs: 61_000 });
    await expect(transcribeVoiceJob(ctx("org_v/prj_v/voice-3.webm"))).rejects.toThrow(/60 seconds/);
    expect(m.whisper).not.toHaveBeenCalled();
    expect(m.removeObject).toHaveBeenCalledTimes(2);
  });

  it("cleans the local upload folder for a disk-stored note", async () => {
    let folder = "";
    m.localCopy.mockImplementationOnce(async () => {
      folder = mkdtempSync(path.join(tmpdir(), "izwi-voice-disk-"));
      mkdirSync(folder, { recursive: true });
      const file = path.join(folder, "audio.upload");
      writeFileSync(file, "x");
      return file;
    });
    const out = await transcribeVoiceJob(ctx("tmp/assistant-voice/job_v9/audio.upload", "job_v9"));
    expect(out.text).toBe("Trim the opening");
    expect(existsSync(folder)).toBe(false);
  });
});
