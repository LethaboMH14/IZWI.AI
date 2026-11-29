// Three 1080×1350 campaign posts built from real screens of the 29 Nov build. Copy states only what the build does.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";

const { fontFamily: display } = loadFraunces("normal", { weights: ["600", "700"], subsets: ["latin"] });
const ui = "Helvetica Neue, Helvetica, Arial, sans-serif";
const C = { charcoal: "#211a14", ivory: "#fcf4e9", amber: "#e79922", muted: "#b9ab98" };

export type PostProps = { kicker: string; title: string; accent: string; body: string; screen: string; crop: [number, number, number]; inset?: boolean }; // crop: source x, y, width in px of the 1920×1080 screen

export const POSTS: Record<string, PostProps> = {
  PostStream: { kicker: "Create", title: "One stream.", accent: "Many stories.", body: "Upload a live stream. IZWI writes a timed transcript on your own computer and suggests scenes, each with a reason.", screen: "screens/s03-studio-1920.png", crop: [360, 95, 1180] },
  PostLanguages: { kicker: "Localise", title: "Captions in", accent: "isiZulu and more.", body: "Translations start as drafts. A person approves every line before anything renders.", screen: "screens/s05-localise-1920.png", crop: [100, 108, 880] },
  PostConsent: { kicker: "Protect", title: "Consent you", accent: "can show.", body: "IZWI records who agreed to what and holds a render until they do. Voice-only consent? The picture is blurred.", screen: "screens/s06-protect-1920.png", crop: [100, 108, 880], inset: true },
};

const Bars: React.FC = () => (
  <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
    {[18, 34, 50, 28, 42, 22, 12].map((h, i) => <span key={i} style={{ width: 6, height: h, borderRadius: 3, background: C.amber }} />)}
  </div>
);

export const Post: React.FC<PostProps> = ({ kicker, title, accent, body, screen, crop, inset }) => {
  const [sx, sy, sw] = crop;
  const k = 936 / sw; // the screen frame is 936 px wide (1080 minus padding)
  return (
    <AbsoluteFill style={{ background: C.charcoal, color: C.ivory, padding: 72, gap: 36 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Bars /><span style={{ font: `700 44px ${display}` }}>IZWI AI</span></div>
        <span style={{ border: `2px solid ${C.amber}`, borderRadius: 999, padding: "8px 20px", font: `600 28px ${ui}` }}>{kicker}</span>
      </div>
      <div style={{ font: `700 96px/1.02 ${display}` }}>{title}<br /><span style={{ color: C.amber }}>{accent}</span></div>
      <div style={{ font: `400 34px/1.4 ${ui}`, color: C.ivory, maxWidth: 900 }}>{body}</div>
      <div style={{ position: "relative", flex: 1, borderRadius: 16, overflow: "hidden", background: C.ivory, boxShadow: "0 20px 60px rgba(0,0,0,.45)" }}>
        <Img src={staticFile(screen)} style={{ position: "absolute", width: 1920 * k, left: -sx * k, top: -sy * k }} />
        {inset && (
          <div style={{ position: "absolute", right: 20, bottom: 20, background: C.charcoal, padding: 12, borderRadius: 12, display: "flex", gap: 10 }}>
            {(["false", "true"] as const).map((b) => (
              <div key={b} style={{ textAlign: "center" }}>
                <Img src={staticFile(`screens/blur-${b}.png`)} style={{ width: 200, borderRadius: 6 }} />
                <div style={{ font: `600 18px ${ui}`, color: C.ivory, marginTop: 6 }}>{b === "true" ? "Voice only" : "Full consent"}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", font: `400 22px ${ui}`, color: C.muted }}>
        <span>Team Sonar · Built for South African creators</span>
        <span>Screens from the 29 Nov 2026 build</span>
      </div>
    </AbsoluteFill>
  );
};
