// Platform-ready renders. Video sources keep the whole frame over a blurred fill; audio-only sources become an
// audiogram (waveform on ivory). Loudness is normalised to -14 LUFS. Captions are burned in from an ASS file.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BIN } from "./env";
import { ffmpeg, runTool, ToolError } from "./media";
import { creativeLook, creativeFrame, LOOKS, type LookId, type FrameId } from "../lib/creative-look";
import {bounds,type Sequence} from "./sequence";
import {fadeForPart} from "../lib/sequence-transition";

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
  hasVideo: boolean; hasAudio: boolean; look?: LookId; frame?: FrameId; fadeInMs?: number; fadeOutMs?: number; ass?: string; onProgress?: (p: number) => void; signal?: AbortSignal;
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
  if (o.hasAudio) {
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
  const parts: string[] = [];
  const grade = LOOKS[creativeLook(o.look)].filter;
  const fades:string[]=[],audioFades:string[]=[];
  const fadeIn=Math.min(Math.max(o.fadeInMs??0,0),Math.floor(dur/2));
  const fadeOut=Math.min(Math.max(o.fadeOutMs??0,0),Math.floor(dur/2));
  if(fadeIn){const d=(fadeIn/1000).toFixed(3);fades.push(`fade=t=in:st=0:d=${d}`);audioFades.push(`afade=t=in:st=0:d=${d}`);}
  if(fadeOut){const d=(fadeOut/1000).toFixed(3),st=((dur-fadeOut)/1000).toFixed(3);fades.push(`fade=t=out:st=${st}:d=${d}`);audioFades.push(`afade=t=out:st=${st}:d=${d}`);}
  const finish = (grade ? ","+grade : "")+",setsar=1,format=yuv420p"+(fades.length?","+fades.join(","):"")+subs;
  if (o.hasVideo) {
    if (creativeFrame(o.frame)==="fill") {
      parts.push(`[0:v]scale=${P.w}:${P.h}:force_original_aspect_ratio=increase:force_divisible_by=2,crop=${P.w}:${P.h}${finish}[v]`);
    } else {
      parts.push(
        `[0:v]split=2[a][b]`,
        `[a]scale=${P.w}:${P.h}:force_original_aspect_ratio=increase,crop=${P.w}:${P.h},boxblur=luma_radius=40:luma_power=2,eq=brightness=-0.05[bg]`,
        `[b]scale=${P.w}:${P.h}:force_original_aspect_ratio=decrease[fg]`,
        `[bg][fg]overlay=(W-w)/2:(H-h)/2${finish}[v]`,
      );
    }
    if (o.hasAudio) parts.push(`[0:a]${normalization},aresample=48000${audioFades.length?","+audioFades.join(","):""}[aout]`);
  } else {
    parts.push(
      `color=c=0xFAF8F4:s=${P.w}x${P.h}:r=30:d=${(dur / 1000).toFixed(3)}[bg]`,
      `[0:a]asplit=2[aw][ax]`,
      `[aw]showwaves=s=${P.w}x${Math.round(P.h * 0.24)}:mode=cline:colors=0xE9A21B:rate=30,format=rgba[w]`,
      `[bg][w]overlay=0:(H-h)/2,format=yuv420p${subs}[v]`,
      `[ax]${normalization},aresample=48000[aout]`,
    );
  }
  const args = ["-ss", (o.startMs / 1000).toFixed(3), "-t", (dur / 1000).toFixed(3), "-i", o.src, "-filter_complex", parts.join(";"), "-map", "[v]"];
  if (o.hasAudio) args.push("-map", "[aout]", "-c:a", "aac", "-b:a", P.abr);
  args.push("-t", (dur / 1000).toFixed(3), "-c:v", "libx264", "-preset", "veryfast", "-crf", String(P.crf), "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30", "-movflags", "+faststart", "-f", "mp4", o.out); // explicit muxer: the release step renders to a .mp4.tmp name first
  await ffmpeg(args, { totalMs: dur, onProgress: o.onProgress, signal: o.signal, cwd: o.workDir });
}

/** Render each ordered source range using the ordinary export renderer, then join the compatible streams. */
export async function renderSequence(o:Parameters<typeof renderClip>[0],sequence:Sequence){
 const total=bounds(sequence).durationMs;
 mkdirSync(o.workDir,{recursive:true});
 let done=0;
 const names:string[]=[];
 for(const [i,p] of sequence.parts.entries()){
  const name=`part-${i}.mp4`,dur=p.endMs-p.startMs;
  await renderClip({...o,...fadeForPart(sequence.transition,i,sequence.parts.length,dur),out:path.join(o.workDir,name),workDir:path.join(o.workDir,`work-${i}`),startMs:p.startMs,endMs:p.endMs,ass:undefined,onProgress:x=>o.onProgress?.((done+x*dur)/total*.94)});
  names.push(name);done+=dur;
 }
 writeFileSync(path.join(o.workDir,"sequence.txt"),names.map(n=>`file '${n}'`).join("\n"),"utf8");
 await ffmpeg(["-f","concat","-safe","1","-i","sequence.txt","-c","copy","-movflags","+faststart","-f","mp4",o.out],{cwd:o.workDir,totalMs:total,signal:o.signal,onProgress:x=>o.onProgress?.(.94+.06*x)});
}