// Synthetic-voice dubbing: refusals, timing and the Gemini 429 retry. Network and ffmpeg are mocked; nothing calls Google.
import { afterEach, describe, expect, it, vi } from "vitest";
import { dubFilter, dubRefusal, DUB_MAX_LINES, DUB_NOTE, fitTempo, pcmToWav, retryDelayMs, ttsLine } from "../src/server/dub";
import { dubEnabled } from "../src/server/flags";

const ok = { flag: true, language: "zu", track: { status: "approved" }, gateOk: true, hasKey: true, lines: 3 };

describe("dub refusals", () => {
  afterEach(() => { delete process.env.IZWI_FLAG_DUB; });
  it("is off unless the server flag is exactly 1", () => {
    expect(dubEnabled()).toBe(false);
    process.env.IZWI_FLAG_DUB = "true"; expect(dubEnabled()).toBe(false);
    process.env.IZWI_FLAG_DUB = "1"; expect(dubEnabled()).toBe(true);
  });
  it("allows an approved track with a clear gate and a key", () => { expect(dubRefusal(ok)).toBeNull(); });
  it("refuses without the flag", () => { expect(dubRefusal({ ...ok, flag: false })).toMatch(/not switched on/); });
  it("refuses a draft or in-review translation", () => {
    expect(dubRefusal({ ...ok, track: { status: "draft" } })).toMatch(/never dubs an unreviewed draft/);
    expect(dubRefusal({ ...ok, track: { status: "in_review" } })).toMatch(/Approve every caption line/);
    expect(dubRefusal({ ...ok, track: undefined })).toMatch(/no captions/);
    expect(dubRefusal({ ...ok, language: null })).toMatch(/Choose/);
  });
  it("refuses when the scene is held for consent", () => { expect(dubRefusal({ ...ok, gateOk: false })).toMatch(/held for consent/); });
  it("refuses without a tested Gemini connection", () => { expect(dubRefusal({ ...ok, hasKey: false })).toMatch(/Gemini connection/); });
  it("refuses an empty or very long scene", () => {
    expect(dubRefusal({ ...ok, lines: 0 })).toMatch(/no caption lines/);
    expect(dubRefusal({ ...ok, lines: DUB_MAX_LINES + 1 })).toMatch(/shorter scene/);
  });
  it("labels every dub as a synthetic voice", () => { expect(DUB_NOTE).toBe("Dubbed with a synthetic voice (Gemini TTS). Not the speaker's own voice."); });
});

describe("dub timing", () => {
  it("speeds a long line up and slows a short one, within natural limits", () => {
    expect(fitTempo(3000, 2000)).toBeCloseTo(1.5);
    expect(fitTempo(1800, 2000)).toBeCloseTo(0.9);
    expect(fitTempo(9000, 2000)).toBe(1.6);
    expect(fitTempo(500, 2000)).toBe(0.8);
    expect(fitTempo(0, 2000)).toBe(1);
  });
  it("places each fitted line at its start on a bed as long as the clip", () => {
    const f = dubFilter([{ startMs: 0, tempo: 1 }, { startMs: 4250.4, tempo: 1.25 }]);
    expect(f).toContain("[1:a]aresample=24000,atempo=1.000,adelay=0:all=1[d0]");
    expect(f).toContain("[2:a]aresample=24000,atempo=1.250,adelay=4250:all=1[d1]");
    expect(f).toContain("[0:a][d0][d1]amix=inputs=3:duration=first:normalize=0[dub]");
  });
  it("wraps raw PCM in a valid mono 16-bit WAV header", () => {
    const wav = pcmToWav(Buffer.alloc(48000), 24000);
    expect(wav.subarray(0, 4).toString()).toBe("RIFF");
    expect(wav.readUInt32LE(24)).toBe(24000);
    expect(wav.readUInt32LE(40)).toBe(48000);
  });
});

describe("Gemini TTS calls", () => {
  const audio = { candidates: [{ content: { parts: [{ inlineData: { data: Buffer.alloc(4800).toString("base64"), mimeType: "audio/L16;codec=pcm;rate=24000" } }] } }] };
  const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("waits the retryDelay Gemini asks for after a 429, then succeeds", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(res(429, { error: { message: "quota", details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "2s" }] } }))
      .mockResolvedValueOnce(res(200, audio));
    const sleep = vi.fn(async () => {});
    const out = await ttsLine("test-key", "Sawubona", { deps: { fetch, sleep } });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(2500);
    expect(out.rate).toBe(24000);
    expect(out.pcm.length).toBe(4800);
    const init = fetch.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(String(fetch.mock.calls[0][0])).toContain("gemini-2.5-flash-preview-tts");
  });

  it("gives up with a plain message after repeated 429s", async () => {
    const fetch = vi.fn().mockImplementation(async () => res(429, { error: { message: "quota" } }));
    await expect(ttsLine("k", "x", { maxTries: 3, deps: { fetch, sleep: async () => {} } })).rejects.toThrow(/rate-limiting/);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("backs off exponentially when no retryDelay is given", () => {
    expect(retryDelayMs(null, 1)).toBe(5000);
    expect(retryDelayMs({}, 3)).toBe(20000);
    expect(retryDelayMs({}, 9)).toBe(60000);
  });

  it("fails clearly when no audio comes back", async () => {
    const fetch = vi.fn().mockResolvedValue(res(200, { candidates: [] }));
    await expect(ttsLine("k", "x", { deps: { fetch, sleep: async () => {} } })).rejects.toThrow(/no audio/);
  });
});
