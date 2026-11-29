// IZWI AI 90-second demo. Team Sonar's own stream opens and closes it with their real audio; the middle is the local
// build working on that stream, captured from the running app on 29 Nov 2026, with a Gemini TTS voice-over.
import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import script from "../voiceover/script.json";

const { fontFamily: display } = loadFraunces("normal", { weights: ["600", "700"], subsets: ["latin"] });
const ui = "Helvetica Neue, Helvetica, Arial, sans-serif";
export const FPS = 30;

// Design tokens from the product (docs/design/DESIGN-SYSTEM.md): charcoal shell, ivory panels, amber actions.
const C = { charcoal: "#211a14", shell: "#2a2522", ivory: "#fcf4e9", ink: "#211a14", amber: "#e79922", amberText: "#8a520a", muted: "#6f6253" };

// Seconds of each voice-over line, measured from the generated WAV files.
const VO: Record<string, number> = { l01: 8.09, l02: 7.89, l03: 7.09, l04: 6.33, l05: 9.73, l06: 7.65, l07: 9.93, l08: 8.29, l09: 3.25, l10: 8.97 };
const GAP = 0.3;
const INTRO = 7.0; // Take 1 with the team's own audio
const OUTRO = 3.6; // end of Take 6: "like and subscribe. Bye!"
const TAKE6_FROM = 2.3;

type Scene = { id: string; label: string; kind: "video" | "screen" | "end"; src?: string; focus?: [number, number]; inset?: boolean };
const SCENES: Scene[] = [
  { id: "l01", label: "The raw stream", kind: "video", src: "team/take3.mp4" },
  { id: "l02", label: "Stories", kind: "screen", src: "screens/s02-stories-1920.png", focus: [0.35, 0.3] },
  { id: "l03", label: "Create · transcript and scenes", kind: "screen", src: "screens/s03-studio-1920.png", focus: [0.62, 0.35] },
  { id: "l04", label: "Editing agent · proposal", kind: "screen", src: "screens/s04-agent-1920.png", focus: [0.85, 0.35] },
  { id: "l05", label: "Localise · isiZulu draft", kind: "screen", src: "screens/s05-localise-1920.png", focus: [0.25, 0.2] },
  { id: "l06", label: "Protect · consent record", kind: "screen", src: "screens/s06-protect-1920.png", focus: [0.4, 0.35], inset: true },
  { id: "l07", label: "Publish · policy pre-check", kind: "screen", src: "screens/s07-publish-1920.png", focus: [0.4, 0.5] },
  { id: "l08", label: "Spatial Canvas", kind: "screen", src: "screens/s08-spatial-1920.png", focus: [0.45, 0.45] },
  { id: "l09", label: "Home", kind: "screen", src: "screens/s09-home-1920.png", focus: [0.2, 0.15] },
  { id: "l10", label: "IZWI AI", kind: "end" },
];

const lineText = (id: string) => script.lines.find((l) => l.id === id)!.text;
const secs = (s: number) => Math.round(s * FPS);

export const timeline = () => {
  let t = INTRO;
  const items = SCENES.map((s) => { const start = t; const len = VO[s.id] + GAP; t += len; return { ...s, start, len }; });
  return { items, outroStart: t, total: t + OUTRO };
};
export const durationInFrames = secs(timeline().total);

const Chip: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", top: 64, right: 48, background: C.charcoal, color: C.ivory, padding: "10px 18px", borderRadius: 10, font: `600 26px ${ui}`, display: "flex", gap: 12, alignItems: "center", boxShadow: "0 6px 20px rgba(0,0,0,.35)" }}>
    <span style={{ width: 12, height: 12, borderRadius: 6, background: C.amber }} />{text}
  </div>
);

const Caption: React.FC<{ text: string; len: number }> = ({ text, len }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 6, secs(len) - 8, secs(len)], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 56, display: "flex", justifyContent: "center", opacity: o }}>
      <div style={{ maxWidth: 1500, background: "rgba(33,26,20,.88)", color: C.ivory, padding: "16px 28px", borderRadius: 12, font: `500 38px/1.3 ${ui}`, textAlign: "center" }}>{text}</div>
    </div>
  );
};

const ScreenScene: React.FC<{ s: Scene & { len: number } }> = ({ s }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const n = secs(s.len);
  const zoom = interpolate(f, [0, n], [1.0, 1.12]);
  const [fx, fy] = s.focus ?? [0.5, 0.5];
  const enter = spring({ frame: f, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill style={{ background: C.shell }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: `${fx * 100}% ${fy * 100}%`, opacity: enter }}>
        <Img src={staticFile(s.src!)} style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {s.inset && (
        <div style={{ position: "absolute", right: 60, top: 130, background: C.ivory, borderRadius: 12, padding: 18, boxShadow: "0 12px 40px rgba(0,0,0,.35)", opacity: interpolate(f, [secs(2.5), secs(3.2)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          <div style={{ display: "flex", gap: 14 }}>
            {(["false", "true"] as const).map((b) => (
              <div key={b} style={{ textAlign: "center" }}>
                <Img src={staticFile(`screens/blur-${b}.png`)} style={{ width: 300, borderRadius: 8 }} />
                <div style={{ font: `600 22px ${ui}`, color: C.ink, marginTop: 8 }}>{b === "true" ? "Voice only: picture blurred" : "Full consent"}</div>
              </div>
            ))}
          </div>
          <div style={{ font: `400 18px ${ui}`, color: C.muted, marginTop: 8 }}>Frames from IZWI's renderer. Whole-frame blur; face-level blur is planned.</div>
        </div>
      )}
      <Chip text={s.label} />
    </AbsoluteFill>
  );
};

const VideoScene: React.FC<{ src: string; label?: string; muted?: boolean; volume?: number; from?: number }> = ({ src, label, muted, volume = 1, from = 0 }) => (
  <AbsoluteFill style={{ background: "black" }}>
    <OffthreadVideo src={staticFile(src)} muted={muted} volume={volume} startFrom={secs(from)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    {label && <Chip text={label} />}
  </AbsoluteFill>
);

const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pillars = ["Create", "Localise", "Protect", "Publish", "Earn"];
  return (
    <AbsoluteFill style={{ background: C.charcoal, color: C.ivory, alignItems: "center", justifyContent: "center", gap: 36 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24, transform: `scale(${spring({ frame: f, fps, config: { damping: 14 } })})` }}>
        <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
          {[28, 52, 76, 44, 64, 34, 20].map((h, i) => <span key={i} style={{ width: 9, height: h, borderRadius: 5, background: C.amber }} />)}
        </div>
        <div style={{ font: `700 132px ${display}` }}>IZWI AI</div>
      </div>
      <div style={{ display: "flex", gap: 18 }}>
        {pillars.map((p, i) => (
          <span key={p} style={{ border: `2px solid ${C.amber}`, color: C.ivory, padding: "10px 22px", borderRadius: 999, font: `600 32px ${ui}`, opacity: interpolate(f, [secs(0.8 + i * 0.35), secs(1.1 + i * 0.35)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>{p}</span>
        ))}
      </div>
      <div style={{ font: `600 44px ${display}`, color: C.amber }}>Your story, in every language.</div>
      <div style={{ font: `500 30px ${ui}` }}>Team Sonar</div>
      <div style={{ position: "absolute", bottom: 40, font: `400 20px ${ui}`, color: "#b9ab98", textAlign: "center", lineHeight: 1.5 }}>
        Screens from IZWI AI running locally on 29 Nov 2026. isiZulu captions shown are an unreviewed draft. Voice-over is synthetic (Gemini TTS).<br />
        Platform posting, analytics and payouts are not shown because they are not built yet.
      </div>
    </AbsoluteFill>
  );
};

export const Demo: React.FC = () => {
  const { items, outroStart } = timeline();
  return (
    <AbsoluteFill style={{ background: C.charcoal }}>
      <Sequence durationInFrames={secs(INTRO)}>
        <VideoScene src="team/take1.mp4" label="Team Sonar · live" />
        <Caption text="Sharp chat, Sawubona, Dumelang, we are live!" len={INTRO} />
      </Sequence>
      {items.map((s) => (
        <Sequence key={s.id} from={secs(s.start)} durationInFrames={secs(s.len)}>
          {s.kind === "video" && <VideoScene src={s.src!} label={s.label} volume={0.12} />}
          {s.kind === "screen" && <ScreenScene s={s} />}
          {s.kind === "end" && <EndCard />}
          <Audio src={staticFile(`vo/${s.id}.wav`)} />
          {s.kind !== "end" && <Caption text={lineText(s.id)} len={s.len} />}
        </Sequence>
      ))}
      <Sequence from={secs(outroStart)} durationInFrames={secs(OUTRO)}>
        <VideoScene src="team/take6.mp4" from={TAKE6_FROM} label="Team Sonar" />
      </Sequence>
    </AbsoluteFill>
  );
};
