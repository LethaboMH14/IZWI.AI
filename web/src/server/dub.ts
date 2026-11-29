// Small, real dubbing (behind IZWI_FLAG_DUB). One synthetic voice line per approved caption line, made with Gemini TTS
// using the workspace's own tested Gemini key, fitted to the line's time slot and placed on one track. The render then
// ducks the original audio and mixes this track in. It is never the speaker's own voice, and every output says so.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { unseal } from "./crypto";
import { all } from "./db";
import { BIN } from "./env";
import { runTool, ToolError } from "./media";

export const DUB_MODEL = "gemini-2.5-flash-preview-tts";
export const DUB_VOICE = "Charon";
export const DUB_NOTE = "Dubbed with a synthetic voice (Gemini TTS). Not the speaker's own voice.";
export const DUB_MAX_LINES = 24;
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${DUB_MODEL}:generateContent`;

export type DubLine = { startMs: number; endMs: number; text: string };
export type DubDeps = { fetch: typeof fetch; sleep: (ms: number) => Promise<void> };
const realDeps: DubDeps = { fetch: (...a) => fetch(...a), sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };

export class DubRefused extends Error {}

// Why a dub may not start. Shared by the API (before queueing) and the render job (before calling TTS).
export function dubRefusal(o: { flag: boolean; language: string | null; track: { status: string } | undefined; gateOk: boolean; hasKey: boolean; lines?: number }): string | null {
  if (!o.flag) return "Dubbing is not switched on for this studio.";
  if (!o.language) return "Choose the caption language to dub.";
  if (!o.track) return "There are no captions in that language yet.";
  if (o.track.status !== "approved") return "Approve every caption line in that language first. IZWI never dubs an unreviewed draft.";
  if (!o.gateOk) return "This scene is held for consent. Dubbing waits for the same yes as any render.";
  if (!o.hasKey) return "Add and test a Gemini connection in Settings to dub.";
  if (o.lines !== undefined && o.lines === 0) return "There are no caption lines in this scene to dub.";
  if (o.lines !== undefined && o.lines > DUB_MAX_LINES) return `This scene has more than ${DUB_MAX_LINES} lines. Dub a shorter scene.`;
  return null;
}

type KeyRow = { key_sealed: string | null };
export async function geminiKey(workspaceId: string): Promise<string | null> {
  const rows = await all<KeyRow>(`SELECT key_sealed FROM provider WHERE workspace_id = ? AND kind = 'gemini' AND last_test_ok = 1 AND key_sealed IS NOT NULL ORDER BY created_at`, workspaceId);
  return rows[0]?.key_sealed ? unseal(rows[0].key_sealed) : null;
}
export async function hasGeminiKey(workspaceId: string): Promise<boolean> {
  return (await all(`SELECT 1 FROM provider WHERE workspace_id = ? AND kind = 'gemini' AND last_test_ok = 1 AND key_sealed IS NOT NULL`, workspaceId)).length > 0;
}

export function pcmToWav(pcm: Buffer, rate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// atempo factor that fits speech into its slot: >1 speeds up. Clamped so the voice stays natural; a line that is still
// too long simply runs into the gap after it.
export function fitTempo(speechMs: number, slotMs: number): number {
  if (speechMs <= 0 || slotMs <= 0) return 1;
  return Math.min(1.6, Math.max(0.8, speechMs / slotMs));
}

// retryDelay from a Google error body ("23s"), else exponential backoff.
export function retryDelayMs(body: unknown, attempt: number): number {
  const text = JSON.stringify(body ?? "");
  const m = text.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  return m ? Math.ceil(Number(m[1]) * 1000) + 500 : Math.min(60_000, 5_000 * 2 ** (attempt - 1));
}

export async function ttsLine(key: string, text: string, o: { voice?: string; maxTries?: number; signal?: AbortSignal; deps?: DubDeps } = {}): Promise<{ pcm: Buffer; rate: number }> {
  const deps = o.deps ?? realDeps;
  const tries = o.maxTries ?? 4;
  const body = { contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: o.voice ?? DUB_VOICE } } } } };
  for (let attempt = 1; attempt <= tries; attempt++) {
    const r = await deps.fetch(ENDPOINT, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: o.signal });
    const j = await r.json().catch(() => null) as { candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string } }[] } }[]; error?: { message?: string } } | null;
    if ((r.status === 429 || r.status >= 500) && attempt < tries) { await deps.sleep(retryDelayMs(j, attempt)); continue; }
    if (!r.ok) throw new ToolError(r.status === 429 ? "Gemini is rate-limiting this key. Try the dub again in a minute." : `Gemini TTS refused the line (${r.status}).`);
    const part = j?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (!part?.inlineData) throw new ToolError("Gemini TTS returned no audio for a line.");
    return { pcm: Buffer.from(part.inlineData.data, "base64"), rate: Number(part.inlineData.mimeType.match(/rate=(\d+)/)?.[1] ?? 24000) };
  }
  throw new ToolError("Gemini is rate-limiting this key. Try the dub again in a minute.");
}

// filter_complex that places each fitted line at its start on a silent bed as long as the clip.
export function dubFilter(placed: { startMs: number; tempo: number }[]): string {
  const parts = placed.map((p, i) => `[${i + 1}:a]aresample=24000,atempo=${p.tempo.toFixed(3)},adelay=${Math.max(0, Math.round(p.startMs))}:all=1[d${i}]`);
  const labels = ["[0:a]", ...placed.map((_, i) => `[d${i}]`)].join("");
  return [...parts, `${labels}amix=inputs=${placed.length + 1}:duration=first:normalize=0[dub]`].join(";");
}

export async function buildDubTrack(o: { key: string; lines: DubLine[]; durMs: number; workDir: string; signal?: AbortSignal; onLine?: (i: number, n: number) => void; deps?: DubDeps }): Promise<string> {
  const dir = path.join(o.workDir, "dub");
  mkdirSync(dir, { recursive: true });
  const placed: { file: string; startMs: number; tempo: number }[] = [];
  for (const [i, line] of o.lines.entries()) {
    o.onLine?.(i, o.lines.length);
    const { pcm, rate } = await ttsLine(o.key, line.text, { signal: o.signal, deps: o.deps });
    const file = path.join(dir, `line-${i}.wav`);
    writeFileSync(file, pcmToWav(pcm, rate));
    const speechMs = (pcm.length / 2 / rate) * 1000;
    placed.push({ file, startMs: line.startMs, tempo: fitTempo(speechMs, line.endMs - line.startMs) });
  }
  const out = path.join(dir, "dub.wav");
  const args = ["-hide_banner", "-y", "-f", "lavfi", "-t", (o.durMs / 1000).toFixed(3), "-i", "anullsrc=r=24000:cl=mono", ...placed.flatMap((p) => ["-i", p.file]),
    "-filter_complex", dubFilter(placed), "-map", "[dub]", "-ac", "1", "-ar", "24000", out];
  const r = await runTool(BIN.ffmpeg, args, { signal: o.signal, timeoutMs: 120_000 });
  if (r.code !== 0) throw new ToolError("Could not assemble the dubbed voice track.");
  return out;
}


