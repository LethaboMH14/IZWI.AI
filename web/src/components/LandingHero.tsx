"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { ArrowRight, ArrowDown, Scissors, Globe, ShieldCheck, PaperPlaneTilt, Coins, Play, Waveform } from "@phosphor-icons/react";
import { Strand } from "@/components/Strand";
import { lines, waveform, type Stage } from "@/lib/demo";
import "@/app/w4-hero.css";
import "@/app/living-voice.css";
import "@/app/editorial-flow.css";

const CinematicHero = dynamic(() => import("@/components/LivingVoiceHero").then(m => m.LivingVoiceHero), { ssr: false, loading: () => <div className="w4-cinema-loading">Preparing the product scene...</div> });

const steps = [
  { name: "Create", icon: Scissors, title: "Find the story in your footage", detail: "Select and trim highlights from a recording.", note: "Sample editing workflow" },
  { name: "Localise", icon: Globe, title: "Keep the voice. Change the language.", detail: "Compare original captions with a draft translation.", note: "Illustrative captions; translation requires review" },
  { name: "Protect", icon: ShieldCheck, title: "Make rights part of the edit", detail: "Record consent and see what needs approval before export.", note: "Illustrative rights checklist" },
  { name: "Publish", icon: PaperPlaneTilt, title: "Prepare the right format", detail: "Choose a crop for your next export.", note: "Preview framing only; export in the studio" },
  { name: "Earn", icon: Coins, title: "Give your work a life beyond the post", detail: "Prepare clips for licensing enquiries.", note: "Enquiry workflow; payments are not enabled" },
] as const;
const sample = lines[2];
const bars = waveform(75);
const formats = ["16:9", "9:16", "1:1"] as const;
type Format = (typeof formats)[number];

export function LandingHero() {
  const [stage, setStage] = useState<Stage>("Create");
  const [lang, setLang] = useState<"src" | "en" | "zu">("src");
  const [format, setFormat] = useState<Format>("16:9");
  const [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState(false);
  const [scene, setScene] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const selected = steps.find((s) => s.name === stage)!;
  const active = steps.findIndex((s) => s.name === stage);
  return (
    <section className="w4-hero editorial-flow" aria-labelledby="w4-title">
      <div className="w4-grid">
        <div className="w4-copy">
          <p className="w4-kicker"><span /> MADE FOR SOUTH AFRICAN CREATORS</p>
          <h1 id="w4-title" tabIndex={-1}>Turn one story<br className="w4-desktop-break" /> into <span>many.</span></h1>
          <div className="w4-hero-aside">
          <p className="w4-intro">Create clips, adapt your captions, manage consent and prepare content for the world. One connected creative workspace, built around your voice.</p>
          <div className="w4-actions">
            <Link href="/sign-in?mode=create" className="w4-primary">Try IZWI AI <ArrowRight weight="bold" size={18}/></Link>
            <a href="#creative" className="w4-secondary"><Play size={16} weight="fill"/> Explore the sample</a>
          </div>
          <p className="w4-small">Private projects. Resumable uploads. Review before export.</p>
          </div>
        </div>

        <div className="w4-showcase">
          <div className="w4-strand" aria-hidden="true">
            <svg viewBox="0 0 800 440" preserveAspectRatio="none">
              {Array.from({length: 5}, (_, i) => <path key={i} className={i === active ? "w4-line-active" : ""} d={`M0 ${210+i*5} C170 ${210+i*5} 180 225 340 225 S585 ${60+i*79} 800 ${60+i*79}`}/>)}
            </svg>
          </div>
          <div className="w4-view-select" role="group" aria-label="Product presentation"><button type="button" aria-pressed={scene} disabled={unavailable} onClick={()=>{setScene(true);setPlaying(false);setVoice(false);}}>3D product view</button><button type="button" aria-pressed={!scene} onClick={()=>setScene(false)}>Interactive studio</button></div>
          {scene ? <CinematicHero onFallback={()=>{setUnavailable(true);setScene(false);}}/> : <>
          {unavailable && <p className="w4-fallback-note">3D is unavailable on this device. Explore the interactive studio below.</p>}
          <div className="w4-board">
            <div className="w4-board-top"><span><Waveform size={17} weight="bold"/> Jozi Stories</span><span className="w4-board-label">INTERACTIVE SAMPLE</span></div>
            <div className="w4-board-content">
              <div className="w4-media">
                <div className="w4-media-label"><span>Source preview</span><span className="w4-mono">EP. 04</span></div>
                <div className="w4-preview" data-format={stage === "Publish" ? format : "16:9"}>
                  {playing && stage === "Create" ? <video src="/video/sample-review.mp4" poster="/img/naledi-wide.jpg" controls autoPlay playsInline muted onEnded={() => setPlaying(false)} aria-label="18-second silent sample review"/> : <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/img/naledi-wide.jpg" alt="Naledi, fictional Jozi Stories host, at a studio microphone" width={1280} height={720} fetchPriority="high"/>
                    {stage === "Create" && <button className="w4-play" onClick={() => setPlaying(true)} aria-label="Play silent 18-second sample"><Play size={24} weight="fill"/></button>}
                    {stage === "Localise" && <p className="w4-caption">{lang === "src" ? sample.words.map(w=>w.t).join(" ") : sample[lang]}</p>}
                    {stage === "Publish" && <span className="w4-format-label">{format} framing</span>}
                  </>}
                </div>
                <div className="w4-media-foot"><span>Naledi · fictional sample</span><span className="w4-mono">{playing && stage === "Create" ? "18s / silent" : "SAMPLE"}</span></div>
                <div className="w4-wave" aria-hidden="true">{bars.map((v,i) => <i key={i} style={{height: `${Math.max(4,Math.round(v*32))}px`}}/>)}</div>
              </div>
              <div className="w4-inspector" aria-live="polite">
                <div className="w4-inspector-label"><selected.icon size={17}/><span>{stage}</span><span className="w4-mono">0{active+1}</span></div>
                <h2>{selected.title}</h2><p>{selected.detail}</p>
                {stage === "Create" && <div className="w4-example"><b>One phone and a borrowed mic</b><small className="w4-mono">00:18 – 00:46 · sample cut</small><p>Starts on a full sentence and ends on a pause.</p></div>}
                {stage === "Localise" && <div className="w4-choice" role="group" aria-label="Sample caption language">{([["src","As spoken"],["en","English"],["zu","isiZulu draft"]] as const).map(([id,label])=><button key={id} type="button" aria-pressed={lang===id} onClick={()=>setLang(id)}>{label}</button>)}</div>}
                {stage === "Protect" && <div className="w4-example"><b>Creator declaration</b><small>Example record</small><b>Guest consent</b><small>Awaiting response · example</small></div>}
                {stage === "Publish" && <div className="w4-choice" role="group" aria-label="Output framing">{formats.map(f=><button key={f} aria-pressed={format===f} onClick={()=>setFormat(f)}>{f}</button>)}</div>}
                {stage === "Earn" && <div className="w4-example"><b>Clip licensing</b><small>Set terms · share a listing · receive enquiries</small></div>}
                <small className="w4-note">{selected.note}</small>
              </div>
            </div>
            <div className="w4-board-bottom"><span>One recording, many outputs</span><button type="button" aria-expanded={voice} onClick={()=>setVoice(v=>!v)}><Waveform size={15}/> {voice ? "Close voice demo" : "Try voice strand"}</button></div>
          </div>
          {voice && <div className="w4-voice"><Strand split={0.52}/></div>}</>}
          <div className="w4-stages" role="group" aria-label="Explore the five stages">
            {steps.map((s,i)=><button key={s.name} type="button" aria-pressed={stage===s.name} onClick={()=>{setStage(s.name);setPlaying(false);setScene(false);}}><span className="w4-step-number">0{i+1}</span><s.icon size={20}/><b>{s.name}</b></button>)}
          </div>
        </div>
      </div>
      <div className="w4-footer"><span>THE CREATIVE WORKSPACE</span><a href="#map">Discover the workflow <ArrowDown size={15}/></a></div>
    </section>
  );
}
