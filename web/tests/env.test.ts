import { afterEach, describe, expect, it, vi } from "vitest";

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; vi.resetModules(); });
const load = async (env: Record<string, string | undefined>) => {
  for (const [k, v] of Object.entries(env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  vi.resetModules();
  return import("../src/server/env");
};

describe("server environment", () => {
  it("refuses a missing master key and one of the wrong length", async () => {
    let env = await load({ IZWI_MASTER_KEY: undefined });
    expect(() => env.masterKey()).toThrow(/not set/);
    env = await load({ IZWI_MASTER_KEY: Buffer.alloc(16, 1).toString("base64url") });
    expect(() => env.masterKey()).toThrow(/32 bytes/);
  });

  it("returns a 32-byte master key", async () => {
    const env = await load({ IZWI_MASTER_KEY: Buffer.alloc(32, 9).toString("base64url") });
    expect(env.masterKey()).toHaveLength(32);
    expect(env.masterKey().equals(Buffer.alloc(32, 9))).toBe(true);
  });

  it("drops a trailing slash from the public address and takes the studio origin from the auth address", async () => {
    const env = await load({ IZWI_PUBLIC_URL: "https://izwi.example.test/", BETTER_AUTH_URL: "https://studio.example.test/some/path" });
    expect(env.PUBLIC_URL).toBe("https://izwi.example.test");
    expect(env.STUDIO_URL).toBe("https://studio.example.test");
  });

  it("falls back to the public address and the local port when nothing is set", async () => {
    const env = await load({ IZWI_PUBLIC_URL: undefined, BETTER_AUTH_URL: undefined });
    expect(env.PUBLIC_URL).toBe("http://localhost:3187");
    expect(env.STUDIO_URL).toBe("http://localhost:3187");
  });

  it("reads limits and tool paths from the environment, with local defaults", async () => {
    let env = await load({ IZWI_MAX_UPLOAD_BYTES: undefined, IZWI_MAX_SOURCE_SECONDS: undefined, IZWI_WHISPER_THREADS: undefined, FFMPEG_PATH: undefined });
    expect(env.LIMITS.uploadBytes).toBe(2 * 1024 ** 3);
    expect(env.LIMITS.sourceSeconds).toBe(3 * 3600);
    expect(env.LIMITS.whisperThreads).toBe(4);
    expect(env.BIN.ffmpeg).toBe("ffmpeg");
    env = await load({ IZWI_MAX_UPLOAD_BYTES: "1000", IZWI_MAX_SOURCE_SECONDS: "60", IZWI_WHISPER_THREADS: "2", FFMPEG_PATH: "/opt/ffmpeg" });
    expect(env.LIMITS).toMatchObject({ uploadBytes: 1000, sourceSeconds: 60, whisperThreads: 2 });
    expect(env.BIN.ffmpeg).toBe("/opt/ffmpeg");
  });
});
