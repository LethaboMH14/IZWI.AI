// IZWI AI motion demo (29 Nov 2026). Team Sonar's own stream opens it; the middle is a live Playwright recording of the
// local build (video/record/run-through.mjs) shown inside a CSS-3D laptop, a phone and a browser frame; a Gemini TTS
// narrator (voice Charon) reads voiceover/script-motion.json with on-screen captions. Every claim is something the build did.
import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, type CalculateMetadataFunction } from "remotion";
import { TransitionSeries, linearTiming, springTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { LightLeak } from "@remotion/light-leaks";
import { getAudioDurationInSeconds } from "@remotion/media-utils";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import motionEdit from "./motion-edit.json";
import showcaseEdit from "./motion-showcase.json";

const { fontFamily: display } = loadFraunces("normal", { weights: ["600", "700"], subsets: ["latin"] });
const ui = "Helvetica Neue, Helvetica, Arial, sans-serif";
export const MFPS = 30;
const C = { charcoal: "#211a14", shell: "#2a2522", night: "#0b0907", ivory: "#fcf4e9", ink: "#211a14", amber: "#e79922", glow: "#efb54b", muted: "#b9ab98", teal: "#19d3c5" };
const s2f = (s: number) => Math.round(s * MFPS);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const TRANS = 15; // frames of each transition overlap

type Frame = "laptop" | "phone" | "browser" | "split" | "full" | "title" | "end";
type Shot = { src: string; from?: number; rate?: number; muted?: boolean; focus?: [number, number]; zoom?: number };
type Status = "works" | "partial" | "planned";
type SceneCfg = { status?: Status; note?: string; id: string; label: string; frame: Frame; vo?: string; caption?: string; dur?: number; kinetic?: string[]; shots?: Shot[]; left?: Shot; right?: Shot; leftLabel?: string; rightLabel?: string; pad?: number; len?: number; voAt?: number; team?: { src: string; at?: number; volume?: number } };
export type EditCfg = { note?: string; coldOpen: number; coldOpenSrc: string; coldOpenAudio?: string; coldOpenCaption: string; browserUrl: string; honesty: string; leaks: number[]; scenes: SceneCfg[] };
export type MotionProps = { durations: Record<string, number>; missing?: string[] };
const EditCtx = React.createContext<{ edit: EditCfg; missing: string[] }>({ edit: motionEdit as unknown as EditCfg, missing: [] });

const clipSources = (e: EditCfg) => [e.coldOpenSrc, ...e.scenes.flatMap((s) => [...(s.shots ?? []), ...(s.left ? [s.left] : []), ...(s.right ? [s.right] : [])].map((x) => x.src))];
// A file is missing when the static server 404s or answers with the Studio's HTML fallback.
const isMissing = async (src: string) => { try { const r = await fetch(staticFile(src), { method: "HEAD" }); return !r.ok || /text\/html/.test(r.headers.get("content-type") ?? ""); } catch { return true; } };

export const makeMetadata = (edit: EditCfg): CalculateMetadataFunction<MotionProps> => async () => {
  const durations: Record<string, number> = {};
  for (const s of edit.scenes) durations[s.id] = s.len ? s.len : s.vo ? await getAudioDurationInSeconds(staticFile(s.vo)).catch(() => s.dur ?? 3) : (s.dur ?? 3);
  const missing: string[] = [];
  for (const src of Array.from(new Set(clipSources(edit)))) if (await isMissing(src)) missing.push(src);
  const total = edit.scenes.reduce((t, s) => t + s2f((durations[s.id] ?? 3) + (s.len ? 0 : (s.pad ?? 0.5))), 0) - TRANS * (edit.scenes.length - 1) + s2f(edit.coldOpen);
  return { durationInFrames: total, props: { durations, missing } };
};
export const calculateMotionMetadata = makeMetadata(motionEdit as unknown as EditCfg);

const STATUS = {
  works: { text: "Works", bg: C.amber, color: C.ink, border: `3px solid ${C.amber}` },
  partial: { text: "Partial", bg: C.ivory, color: C.ink, border: `3px solid ${C.amber}` },
  planned: { text: "Planned", bg: C.ivory, color: C.ink, border: "3px dashed #d3a96f" },
} as const;
const StatusPill: React.FC<{ status: Status }> = ({ status }) => {
  const st = STATUS[status];
  return <div style={{ position: "absolute", top: 52, right: 56, background: st.bg, color: st.color, border: st.border, padding: "8px 24px", borderRadius: 999, font: `700 30px ${ui}`, boxShadow: "0 8px 24px rgba(0,0,0,.4)" }}>{st.text}</div>;
};


// Captions: the narrator's words, a few at a time, so they track the voice.
const Captions: React.FC<{ text: string; len: number }> = ({ text, len }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 7) chunks.push(words.slice(i, i + 7).join(" "));
  const per = Math.max(1, Math.floor((len - 6) / chunks.length));
  const idx = Math.min(chunks.length - 1, Math.floor(f / per));
  const local = f - idx * per;
  const o = interpolate(local, [0, 4], [0, 1], clamp) * interpolate(f, [len - 8, len], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 44, display: "flex", justifyContent: "center", opacity: o }}>
      <div style={{ background: "rgba(17,13,9,.86)", color: C.ivory, padding: "12px 26px", borderRadius: 12, font: `500 36px/1.3 ${ui}`, border: "1px solid rgba(231,153,34,.35)" }}>{chunks[idx]}</div>
    </div>
  );
};

const StageLabel: React.FC<{ text: string }> = ({ text }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const x = interpolate(spring({ frame: f - 4, fps, config: { damping: 18 } }), [0, 1], [-420, 0]);
  return (
    <div style={{ position: "absolute", top: 52, left: 56, transform: `translateX(${x}px)`, display: "flex", alignItems: "center", gap: 14, background: C.charcoal, color: C.ivory, padding: "12px 22px 12px 16px", borderRadius: 12, font: `600 28px ${ui}`, boxShadow: "0 10px 30px rgba(0,0,0,.45)" }}>
      <Wave h={26} />{text}
    </div>
  );
};

const Wave: React.FC<{ h?: number; color?: string }> = ({ h = 40, color = C.amber }) => {
  const f = useCurrentFrame();
  return <div style={{ display: "flex", gap: h / 9, alignItems: "center", height: h }}>{[0.4, 0.75, 1, 0.6, 0.85, 0.5, 0.3].map((k, i) => <span key={i} style={{ width: h / 6, borderRadius: h, background: color, height: h * (0.35 + 0.65 * k * (0.75 + 0.25 * Math.sin(f / 4 + i))) }} />)}</div>;
};


// On-screen kinetic text for beats without narration (new features shown, not voiced).
const Kinetic: React.FC<{ lines: string[]; len: number }> = ({ lines, len }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ position: "absolute", right: 64, top: 150, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 14 }}>
      {lines.map((t, i) => { const k = spring({ frame: f - 6 - i * 8, fps, config: { damping: 14 } }); const out = interpolate(f, [len - 10, len], [1, 0], clamp);
        return <div key={i} style={{ opacity: k * out, transform: `translateX(${interpolate(k, [0, 1], [80, 0])}px)`, background: i === 0 ? C.amber : "rgba(17,13,9,.88)", color: i === 0 ? C.ink : C.ivory, padding: i === 0 ? "12px 24px" : "10px 20px", borderRadius: 12, font: i === 0 ? `700 44px ${display}` : `500 28px ${ui}`, maxWidth: 720, textAlign: "right", boxShadow: "0 10px 30px rgba(0,0,0,.4)" }}>{t}</div>; })}
    </div>
  );
};

const Clip: React.FC<{ shot: Shot; len: number; style?: React.CSSProperties }> = ({ shot, len, style }) => {
  const f = useCurrentFrame();
  const z = shot.zoom ?? 1.12; const [fx, fy] = shot.focus ?? [0.5, 0.5];
  const scale = interpolate(f, [0, len], [1, z], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const isImg = /\.(png|jpe?g)$/i.test(shot.src);
  const { missing } = React.useContext(EditCtx);
  if (missing.includes(shot.src)) return (
    <div style={{ position: "absolute", inset: 0, background: C.charcoal, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, ...style }}>
      <div style={{ font: `600 44px ${ui}`, color: C.ivory }}>Recording to come</div>
      <div style={{ font: `500 28px ${ui}`, color: C.muted }}>{shot.src}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#000", ...style }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${scale})`, transformOrigin: `${fx * 100}% ${fy * 100}%` }}>
        {isImg ? <Img src={staticFile(shot.src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <OffthreadVideo src={staticFile(shot.src)} startFrom={s2f(shot.from ?? 0)} playbackRate={shot.rate ?? 1} muted={shot.muted ?? true} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
    </div>
  );
};

// Shots inside one scene play back to back, splitting the scene evenly.
const Shots: React.FC<{ shots: Shot[]; len: number }> = ({ shots, len }) => {
  const each = Math.ceil(len / shots.length);
  return <>{shots.map((s, i) => <Sequence key={i} from={i * each} durationInFrames={each}><Clip shot={s} len={each} /></Sequence>)}</>;
};

const Night: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 120%, #3a2614 0%, ${C.night} 60%)` }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(162,116,65,.22) 1px,transparent 1px),linear-gradient(90deg,rgba(162,116,65,.22) 1px,transparent 1px)", backgroundSize: "80px 80px", backgroundPosition: `0 ${(f * 1.2) % 80}px`, transform: "perspective(420px) rotateX(62deg) translateY(38%)", maskImage: "linear-gradient(transparent, #000 70%)" }} />
    </AbsoluteFill>
  );
};

const Laptop: React.FC<{ children: React.ReactNode; len: number; enter: boolean; push?: number }> = ({ children, len, enter, push = 1.08 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const k = enter ? spring({ frame: f, fps, config: { damping: 16, mass: 1.1 } }) : 1;
  const rx = interpolate(k, [0, 1], [58, 8]), ty = interpolate(k, [0, 1], [700, 0]), rz = interpolate(k, [0, 1], [-8, 0]);
  const pushIn = interpolate(f, [0, len], [1, push], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <AbsoluteFill style={{ perspective: 2200, alignItems: "center", justifyContent: "center" }}>
      <div style={{ transformStyle: "preserve-3d", transform: `translateY(${ty - 40}px) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${0.84 * pushIn})` }}>
        <div style={{ width: 1480, height: 833 + 36, background: "linear-gradient(#2d2925,#1a1714)", borderRadius: "26px 26px 8px 8px", padding: "18px 18px 18px", boxShadow: "0 50px 120px rgba(0,0,0,.7), inset 0 0 0 2px #3b352f" }}>
          <div style={{ position: "relative", width: 1444, height: 812, borderRadius: 6, overflow: "hidden", background: "#000" }}>{children}</div>
        </div>
        <div style={{ width: 1680, height: 30, marginLeft: -100, background: "linear-gradient(#5a524a,#2b2622)", borderRadius: "0 0 28px 28px", transform: "rotateX(-70deg)", transformOrigin: "top", boxShadow: "0 30px 50px rgba(0,0,0,.6)" }} />
      </div>
    </AbsoluteFill>
  );
};

const Phone: React.FC<{ children: React.ReactNode; label?: string; x?: number; delay?: number }> = ({ children, label, x = 0, delay = 0 }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const k = spring({ frame: f - delay, fps, config: { damping: 15 } });
  return (
    <div style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(calc(-50% + ${x}px), calc(-50% + ${interpolate(k, [0, 1], [900, 0])}px)) rotateY(${interpolate(k, [0, 1], [30, x ? (x < 0 ? 8 : -8) : 0])}deg)` }}>
      <div style={{ width: 430, height: 880, borderRadius: 64, background: "#141210", padding: 16, boxShadow: "0 40px 100px rgba(0,0,0,.7), inset 0 0 0 3px #3b352f" }}>
        <div style={{ position: "relative", width: 398, height: 848, borderRadius: 50, overflow: "hidden", background: "#000" }}>{children}</div>
      </div>
      {label && <div style={{ textAlign: "center", marginTop: 22, color: C.ivory, font: `600 30px ${ui}` }}>{label}</div>}
    </div>
  );
};

const Browser: React.FC<{ children: React.ReactNode; url: string }> = ({ children, url }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const k = spring({ frame: f, fps, config: { damping: 18 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `scale(${interpolate(k, [0, 1], [0.85, 1])})`, opacity: k, width: 1500, borderRadius: 16, overflow: "hidden", boxShadow: "0 40px 100px rgba(0,0,0,.6)", background: "#f1ede6" }}>
        <div style={{ height: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 18px", background: "#e7e1d7" }}>
          {["#e0675b", "#e8b84b", "#62b95d"].map((c) => <span key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
          <div style={{ marginLeft: 20, flex: 1, background: "#fff", borderRadius: 8, padding: "7px 14px", font: `500 20px ${ui}`, color: "#4a453d" }}>{url}</div>
        </div>
        <div style={{ position: "relative", width: 1500, height: 844 }}>{children}</div>
      </div>
    </AbsoluteFill>
  );
};

const Title: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const words = ["One", "story", "→", "many."];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 40 }}>
      <Wave h={90} />
      <div style={{ display: "flex", gap: 34, font: `700 150px ${display}`, color: C.ivory }}>
        {words.map((w, i) => { const k = spring({ frame: f - 5 - i * 6, fps, config: { damping: 12 } }); return <span key={i} style={{ transform: `translateY(${interpolate(k, [0, 1], [120, 0])}px) rotate(${interpolate(k, [0, 1], [8, 0])}deg)`, opacity: k, color: w === "→" ? C.amber : undefined }}>{w}</span>; })}
      </div>
      <div style={{ font: `500 40px ${ui}`, color: C.muted, opacity: interpolate(f, [20, 32, len - 10, len], [0, 1, 1, 0], clamp) }}>IZWI AI · Team Sonar</div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const { edit } = React.useContext(EditCtx);
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const pillars = ["Create", "Localise", "Protect", "Publish", "Earn"];
  return (
    <AbsoluteFill style={{ background: C.charcoal, color: C.ivory, alignItems: "center", justifyContent: "center", gap: 34 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26, transform: `scale(${spring({ frame: f, fps, config: { damping: 14 } })})` }}>
        <Wave h={84} /><div style={{ font: `700 132px ${display}` }}>IZWI AI</div>
      </div>
      <div style={{ display: "flex", gap: 18 }}>
        {pillars.map((p, i) => <span key={p} style={{ border: `2px solid ${C.amber}`, padding: "10px 22px", borderRadius: 999, font: `600 32px ${ui}`, opacity: interpolate(f, [s2f(0.8 + i * 0.3), s2f(1.1 + i * 0.3)], [0, 1], clamp), transform: `translateY(${interpolate(f, [s2f(0.8 + i * 0.3), s2f(1.1 + i * 0.3)], [20, 0], clamp)}px)` }}>{p}</span>)}
      </div>
      <div style={{ font: `600 44px ${display}`, color: C.amber }}>Your story, in every language.</div>
      <div style={{ font: `500 30px ${ui}` }}>Team Sonar</div>
      <div style={{ position: "absolute", bottom: 34, font: `400 20px ${ui}`, color: C.muted, textAlign: "center", lineHeight: 1.5, maxWidth: 1600 }}>{edit.honesty}</div>
    </AbsoluteFill>
  );
};

const Scene: React.FC<{ s: SceneCfg; len: number; first: boolean }> = ({ s, len, first }) => {
  const { edit } = React.useContext(EditCtx);
  const body = (() => {
    switch (s.frame) {
      case "title": return <Title len={len} />;
      case "end": return <EndCard />;
      case "full": return <Shots shots={s.shots!} len={len} />;
      case "laptop": return <><Night /><Laptop len={len} enter={first}><Shots shots={s.shots!} len={len} /></Laptop></>;
      case "browser": return <><Night /><Browser url={edit.browserUrl}><Shots shots={s.shots!} len={len} /></Browser></>;
      case "phone": return <><Night /><Phone label={s.leftLabel}><Shots shots={s.shots!} len={len} /></Phone></>;
      case "split": return <><Night />
        <Phone x={-330} label={s.leftLabel}><Clip shot={s.left!} len={len} /></Phone>
        <Phone x={330} delay={8} label={s.rightLabel}><Clip shot={s.right!} len={len} /></Phone>
      </>;
    }
  })();
  return (
    <AbsoluteFill style={{ background: C.night }}>
      {body}
      {s.frame !== "title" && s.frame !== "end" && <StageLabel text={s.label} />}
      {s.status && <StatusPill status={s.status} />}
      {s.vo && <Sequence from={s2f(s.voAt ?? 0)}><Audio src={staticFile(s.vo)} /></Sequence>}
      {s.team && <Sequence from={s2f(s.team.at ?? 0)}><Audio src={staticFile(s.team.src)} volume={s.team.volume ?? 1} /></Sequence>}
      {s.kinetic && <Kinetic lines={s.kinetic} len={len} />}
      {s.right && !s.right.muted && <Audio src={staticFile(s.right.src)} startFrom={s2f(s.right.from ?? 0)} volume={0.9} />}
      {s.caption && s.frame !== "end" && <Captions text={s.caption} len={len} />}
    </AbsoluteFill>
  );
};

const transitionFor = (i: number) => {
  const kinds = [fade(), slide({ direction: "from-right" }), wipe({ direction: "from-left" }), slide({ direction: "from-bottom" })];
  return kinds[i % kinds.length] as unknown as ReturnType<typeof fade>;
};

const MotionBody: React.FC<MotionProps & { edit: EditCfg }> = ({ durations, edit, missing = [] }) => {
  const SCENES = edit.scenes;
  const lens = SCENES.map((s) => s2f((durations[s.id] ?? 3) + (s.len ? 0 : (s.pad ?? 0.5))));
  const firstLaptop = SCENES.findIndex((s) => s.frame === "laptop");
  return (
    <EditCtx.Provider value={{ edit, missing }}>
    <AbsoluteFill style={{ background: C.night }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={s2f(edit.coldOpen)}>
          <Clip shot={{ src: edit.coldOpenSrc, muted: !!edit.coldOpenAudio, zoom: 1.06 }} len={s2f(edit.coldOpen)} />
          {edit.coldOpenAudio && <Sequence from={6}><Audio src={staticFile(edit.coldOpenAudio)} /></Sequence>}
          <StageLabel text="Team Sonar · live" />
          <Captions text={edit.coldOpenCaption} len={s2f(edit.coldOpen)} />
        </TransitionSeries.Sequence>
        {SCENES.map((s, i) => (
          <React.Fragment key={s.id}>
            <TransitionSeries.Transition presentation={transitionFor(i)} timing={i % 2 ? springTiming({ config: { damping: 200 }, durationInFrames: TRANS }) : linearTiming({ durationInFrames: TRANS })} />
            <TransitionSeries.Sequence durationInFrames={lens[i]}>
              <Scene s={s} len={lens[i]} first={i === firstLaptop} />
            </TransitionSeries.Sequence>
          </React.Fragment>
        ))}
      </TransitionSeries>
      {/* Light leaks between the pillars */}
      {edit.leaks.map((at: number, i: number) => <Sequence key={i} from={s2f(at)} durationInFrames={s2f(1.2)}><AbsoluteFill style={{ opacity: 0.55 }}><LightLeak seed={i + 3} hueShift={i * 20} /></AbsoluteFill></Sequence>)}
    </AbsoluteFill>
    </EditCtx.Provider>
  );
};

export const Motion: React.FC<MotionProps> = (p) => <MotionBody {...p} edit={motionEdit as unknown as EditCfg} />;

export const Showcase: React.FC<MotionProps> = (p) => <MotionBody {...p} edit={showcaseEdit as unknown as EditCfg} />;
export const calculateShowcaseMetadata = makeMetadata(showcaseEdit as unknown as EditCfg);
