// Platform-ready renders. Video sources keep the whole frame over a blurred fill; audio-only sources become an
// audiogram (waveform on ivory). Loudness is normalised to -14 LUFS. Captions are burned in from an ASS file.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BIN } from "./env";
import { ffmpeg, runTool, ToolError } from "./media";

export const PRESETS = {
  vertical: { label: "9:16 vertical", w: 1080, h: 1920, crf: 21, abr: "128k", use: "Reels, Shorts, TikTok" },
  square: { label: "1:1 square", w: 1080, h: 1080, crf: 21, abr: "128k", use: "Feed posts" },
  wide: { label: "16:9 wide", w: 1920, h: 1080, crf: 21, abr: "128k", use: "YouTube, web" },
  small: { label: "Small file", w: 720, h: 1280, crf: 28, abr: "96k", use: "WhatsApp Status and low data" },
} as const;
export type PresetId = keyof typeof PRESETS;
export const isPreset = (p: string): p is PresetId => Object.hasOwn(PRESETS, p);

export async function renderClip(o: {
  src: string; out: string; workDir: string; startMs: number; endMs: number; preset: PresetId;
  hasVideo: boolean; hasAudio: boolean; blurPicture?: boolean; ass?: string;
  /** Optional synthetic voice track (a dub). The original audio is ducked to 15% and the track mixed in. */
  voiceTrack?: string; onProgress?: (p: number) => void; signal?: AbortSignal;
}) {
  const P = PRESETS[o.preset];
  const dur = o.endMs - o.startMs;
  mkdirSync(o.workDir, { recursive: true });
  let subs = "";
  if (o.ass) {
    writeFileSync(path.join(o.workDir, "captions.ass"), o.ass, "utf8");
    mkdirSync(path.join(o.workDir, "fonts"), { recursive: true });
    copyFileSync(path.join(BIN.fonts, "ArchivoBlack-Regular.ttf"), path.join(o.workDir, "fonts", "ArchivoBlack-Regular.ttf"));
    subs = ",subtitles=captions.ass:fontsdir=fonts";
  }
  // Measure the selected clip first. A single dynamic loudnorm pass can miss the target
  // substantially; the second pass uses the measured values for this exact interval.
  let normalization = "loudnorm=I=-14:TP=-1.5:LRA=11";
  if (o.hasAudio && !o.voiceTrack) {
    const measured = await runTool(BIN.ffmpeg, ["-hide_banner", "-ss", (o.startMs / 1000).toFixed(3), "-t", (dur / 1000).toFixed(3), "-i", o.src, "-vn", "-af", `${normalization}:print_format=json`, "-f", "null", "-"], { signal: o.signal, timeoutMs: Math.max(60_000, Math.min(6 * 3600_000, dur * 20)) });
    if (measured.code !== 0) throw new ToolError("Could not measure audio loudness.");
    const match = measured.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
    if (!match) throw new ToolError("Could not read audio loudness measurements.");
    const m = JSON.parse(match[0]) as Record<string, string>;
    const fields = ["input_i", "input_tp", "input_lra", "input_thresh", "target_offset"];
    // Silence has infinite measurements and cannot be normalized to an integrated target.
    if (fields.every((key) => Number.isFinite(Number(m[key])))) {
      normalization += `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
    }
  }
  // With a dub, the mix is new audio, so loudness is normalised in one dynamic pass instead of the measured one.
  const mixed = o.voiceTrack ? (o.hasAudio ? `[duck][1:a]amix=inputs=2:duration=first:normalize=0,${normalization}` : `[1:a]apad,${normalization}`) : null;
  const audioOut = o.hasAudio || !!o.voiceTrack;
  const parts: string[] = [];
  if (o.hasVideo) {
    parts.push(
      `[0:v]split=2[a][b]`,
      `[a]scale=${P.w}:${P.h}:force_original_aspect_ratio=increase,crop=${P.w}:${P.h},boxblur=luma_radius=40:luma_power=2,eq=brightness=-0.05[bg]`,
      `[b]scale=${P.w}:${P.h}:force_original_aspect_ratio=decrease${o.blurPicture ? ",boxblur=luma_radius=30:luma_power=3:chroma_radius=15" : ""}[fg]`,
      `[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuv420p${subs}[v]`,
    );
    if (mixed) { if (o.hasAudio) parts.push(`[0:a]volume=0.15[duck]`); parts.push(`${mixed},aresample=48000[aout]`); }
    else if (o.hasAudio) parts.push(`[0:a]${normalization},aresample=48000[aout]`);
  } else {
    parts.push(
      `color=c=0xFAF8F4:s=${P.w}x${P.h}:r=30:d=${(dur / 1000).toFixed(3)}[bg]`,
      `[0:a]asplit=2[aw][ax]`,
      `[aw]showwaves=s=${P.w}x${Math.round(P.h * 0.24)}:mode=cline:colors=0xE9A21B:rate=30,format=rgba[w]`,
      `[bg][w]overlay=0:(H-h)/2,format=yuv420p${subs}[v]`,
      mixed ? `[ax]volume=0.15[duck];${mixed},aresample=48000[aout]` : `[ax]${normalization},aresample=48000[aout]`,
    );
  }
  const args = ["-ss", (o.startMs / 1000).toFixed(3), "-t", (dur / 1000).toFixed(3), "-i", o.src, ...(o.voiceTrack ? ["-i", o.voiceTrack] : []), "-filter_complex", parts.join(";"), "-map", "[v]"];
  if (audioOut) args.push("-map", "[aout]", "-c:a", "aac", "-b:a", P.abr);
  args.push("-t", (dur / 1000).toFixed(3), "-c:v", "libx264", "-preset", "veryfast", "-crf", String(P.crf), "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart", "-f", "mp4", o.out); // explicit muxer: the release step renders to a .mp4.tmp name first
  await ffmpeg(args, { totalMs: dur, onProgress: o.onProgress, signal: o.signal, cwd: o.workDir });
}

// ---------- Creator-drawn region blur PREVIEW (behind IZWI_FLAG_REGION_BLUR) ----------
// A manual rectangle, not face detection. Previews are short, scaled down and never registered as an output.
export type BlurRect = { x: number; y: number; w: number; h: number };
export const BLUR_MIN_SIZE = 0.05;
export const BLUR_PREVIEW_MAX_SEC = 6;

/** Clamp a fractional rectangle into the frame (min 5% per side). Returns null when it is unusable. */
export function normalizeBlurRect(r: Partial<BlurRect> | null | undefined): BlurRect | null {
  if (!r) return null;
  const { x, y, w, h } = r;
  if (![x, y, w, h].every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if ((w as number) < BLUR_MIN_SIZE || (h as number) < BLUR_MIN_SIZE) return null;
  const cw = Math.min(1, w as number), ch = Math.min(1, h as number);
  const round = (n: number) => Math.round(n * 10000) / 10000;
  return { x: round(Math.min(Math.max(0, x as number), 1 - cw)), y: round(Math.min(Math.max(0, y as number), 1 - ch)), w: round(cw), h: round(ch) };
}

/** filter_complex: scale to <=720p, copy the rectangle, blur it hard (gaussian), overlay it back. Output label [v]. */
export function regionBlurFilter(rect: BlurRect): string {
  const r = normalizeBlurRect(rect);
  if (!r) throw new ToolError("Draw a blur rectangle at least 5% wide and tall, inside the picture.");
  // Even sizes keep yuv420p happy; the radius is capped by the crop so small rectangles stay valid.
  const even = (e: string) => `2*trunc((${e})/2)`;
  const crop = `crop=w=${even(`iw*${r.w}`)}:h=${even(`ih*${r.h}`)}:x=${even(`iw*${r.x}`)}:y=${even(`ih*${r.y}`)}`;
  // gblur has no radius-vs-size limit, so even a 5% rectangle stays valid (boxblur rejects radii over half the crop).
  const blur = "gblur=sigma=14:steps=3";
  return [
    "[0:v]scale=-2:'min(720\,ih)',format=yuv420p,split=2[base][reg]",
    `[reg]${crop},${blur}[blur]`,
    `[base][blur]overlay=x=${even(`W*${r.x}`)}:y=${even(`H*${r.y}`)},format=yuv420p[v]`,
  ].join(";");
}

/** ffmpeg args for a short MP4 preview (no audio) or, with still, one JPEG frame. */
export function regionBlurPreviewArgs(o: { src: string; out: string; rect: BlurRect; atSec: number; durSec?: number; still?: boolean }): string[] {
  const at = Math.max(0, Number.isFinite(o.atSec) ? o.atSec : 0);
  const dur = Math.min(BLUR_PREVIEW_MAX_SEC, Math.max(0.5, o.durSec ?? 4));
  const base = ["-ss", at.toFixed(3), "-i", o.src, "-filter_complex", regionBlurFilter(o.rect), "-map", "[v]", "-an"];
  return o.still
    ? [...base, "-frames:v", "1", "-q:v", "3", "-f", "image2", o.out]
    : [...base, "-t", dur.toFixed(3), "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-f", "mp4", o.out];
}

/** Runs the preview synchronously (short, scaled-down). Throws ToolError on failure or timeout. */
export async function makeRegionBlurPreview(o: { src: string; out: string; rect: BlurRect; atSec: number; durSec?: number; still?: boolean; signal?: AbortSignal }) {
  mkdirSync(path.dirname(o.out), { recursive: true });
  const r = await runTool(BIN.ffmpeg, ["-y", "-hide_banner", "-nostats", ...regionBlurPreviewArgs(o)], { signal: o.signal, timeoutMs: 60_000 });
  if (r.code !== 0) throw new ToolError(`FFmpeg could not make the blur preview: ${r.stderr.split(/\r?\n/).filter(Boolean).slice(-3).join(" ").slice(-400)}`);
}
