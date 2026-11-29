// Gemini TTS for the demo voice-over. Reads the key from GEMINI_API_KEY (never printed or written). Usage:
//   GEMINI_API_KEY=... npx tsx gemini-tts.mts list
//   GEMINI_API_KEY=... npx tsx gemini-tts.mts say models/gemini-2.5-flash-preview-tts Charon script.json out/ [lineId]
// The 29 Nov voice-over used gemini-2.5-flash-preview-tts with the voice Charon. gemini-3.8-flash-tts read the style
// instruction aloud, so it was not used.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const key = process.env.GEMINI_API_KEY;
if (!key) { console.error("Set GEMINI_API_KEY."); process.exit(1); }
const base = "https://generativelanguage.googleapis.com/v1beta";
const [cmd, ...rest] = process.argv.slice(2);

if (cmd === "list") {
  const r = await fetch(`${base}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  const j = await r.json() as { models?: { name: string; supportedGenerationMethods?: string[] }[]; error?: { message: string } };
  if (!r.ok) { console.log("error", r.status, j.error?.message); process.exit(1); }
  console.log(j.models!.filter((m) => /tts|audio|speech/i.test(m.name)).map((m) => m.name).join("\n"));
} else if (cmd === "say") {
  const [model, voice, scriptFile, outDir, only] = rest;
  const script = JSON.parse(readFileSync(scriptFile, "utf8")) as { lines: { id: string; text: string }[] };
  mkdirSync(outDir, { recursive: true });
  for (const line of script.lines.filter((l) => !only || l.id === only)) {
    const prompt = `Say in a warm, confident South African English accent: ${line.text}`;
    const body = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } };
    let ok = false; await new Promise((res) => setTimeout(res, 7_000));
    for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
      const r = await fetch(`${base}/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
      const j = await r.json() as { candidates?: { content?: { parts?: { inlineData?: { data: string; mimeType: string } }[] } }[]; error?: { message: string } };
      const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!r.ok || !part?.inlineData) { console.log(line.id, "attempt", attempt, "failed", r.status, (j.error?.message ?? "no audio").slice(0, 80)); await new Promise((res) => setTimeout(res, 35_000)); continue; }
      const pcm = Buffer.from(part.inlineData.data, "base64");
      const rate = Number(part.inlineData.mimeType.match(/rate=(\d+)/)?.[1] ?? 24000);
      // Wrap raw 16-bit mono PCM in a WAV header.
      const h = Buffer.alloc(44);
      h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
      h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
      writeFileSync(path.join(outDir, `${line.id}.wav`), Buffer.concat([h, pcm]));
      console.log(line.id, "ok", (pcm.length / 2 / rate).toFixed(2) + "s", part.inlineData.mimeType);
      ok = true;
    }
  }
}
