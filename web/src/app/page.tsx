"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, ArrowUp, List, X, CellSignalMedium, DownloadSimple, WhatsappLogo, CaretDown } from "@phosphor-icons/react";
import { Mark } from "@/components/Mark";
import { LandingHero } from "@/components/LandingHero";
import { CreativeShowcase } from "@/components/CreativeShowcase";
import { CaptionPlayer, type CapMode } from "@/components/CaptionPlayer";
import { StoryMap } from "@/components/StoryMap";
import { MarketMap } from "@/components/MarketMap";
import { makers } from "@/lib/platform";
import { plans, stages } from "@/lib/demo";
import "./w4-landing.css";

const navLinks = [{id:"map",label:"Workflow"},{id:"makers",label:"For creators"},{id:"speak",label:"Languages"},{id:"price",label:"Pricing"}];
const descriptions = {
  Create: { h: "Find the moments worth sharing.", p: "Upload a recording, review suggested clips and refine your cuts before moving on." },
  Localise: { h: "Keep the meaning in every version.", p: "Review caption tracks and draft translations, including names and mixed-language speech." },
  Protect: { h: "Know what you have permission to use.", p: "Record declarations and guest consent. Missing approval can hold affected exports." },
  Publish: { h: "Prepare content for its destination.", p: "Render MP4 and caption files in different formats, ready to download. Direct posting depends on connected services." },
  Earn: { h: "Open a new route to licensing.", p: "Prepare a clip listing and handle enquiries directly. Payments and commissions are not enabled." },
} satisfies Record<(typeof stages)[number], {h:string;p:string}>;
const audiences = ["Podcast","Video","Education","Music","Film","Animation","Client work"];
const features = [
 { icon:CellSignalMedium,title:"Resume an upload",body:"Pick up from the last confirmed chunk when your connection drops." },
 { icon:WhatsappLogo,title:"Share a review link",body:"Let guests review or respond on their phones without installing another app." },
 { icon:DownloadSimple,title:"Review a lighter preview",body:"Work with a smaller proxy before rendering a full-quality output." },
];

export default function Landing() {
 const [mode,setMode]=useState<CapMode>("src");
 const [stage,setStage]=useState<(typeof stages)[number]>("Create");
 const [maker,setMaker]=useState("podcast");
 const [menu,setMenu]=useState(false);
 const [explore,setExplore]=useState(false);
 const selected=makers.find(m=>m.id===maker)!;
 return (
 <main className="landing w4-landing">
  <header className="nav" id="top">
   <a href="#w4-title" className="w4-skip">Skip to content</a>
   <Mark/>
   <nav aria-label="Main">{navLinks.map(l=><a key={l.id} href={"#"+l.id}>{l.label}</a>)}</nav>
   <div className="nav-cta"><Link href="/sign-in" className="link">Sign in</Link><Link href="/sign-in?mode=create" className="btn">Try IZWI AI <ArrowRight weight="bold"/></Link><button type="button" className="w4-menu-toggle" aria-label={menu?"Close navigation":"Open navigation"} aria-expanded={menu} aria-controls="w4-mobile-nav" onClick={()=>setMenu(v=>!v)}>{menu?<X size={22}/>:<List size={22}/>}</button></div>
   {menu&&<nav id="w4-mobile-nav" className="w4-mobile-nav" aria-label="Mobile navigation">{navLinks.map(l=><a key={l.id} href={"#"+l.id} onClick={()=>setMenu(false)}>{l.label}</a>)}<Link href="/sign-in">Sign in</Link></nav>}
  </header>
  <LandingHero/>
  <CreativeShowcase/>
  <section className="w4-section w4-workflow" id="map">
   <div className="w4-inner">
    <header className="w4-section-head"><div><span className="w4-index">01 / WORKFLOW</span><h2>One project. Five connected stages.</h2></div><p>Keep edits, languages, permissions and outputs connected to the original recording.</p></header>
    <div className="w4-workflow-grid">
     <div className="w4-workflow-controls">
      <div className="w4-stage-list" role="group" aria-label="Workflow stages">{stages.map((s,i)=><button key={s} type="button" aria-pressed={stage===s} onClick={()=>setStage(s)}><span className="w4-mono">0{i+1}</span>{s}<ArrowRight size={16}/></button>)}</div>
      <div className="w4-stage-explain" aria-live="polite"><h3>{descriptions[stage].h}</h3><p>{descriptions[stage].p}</p></div>
     </div>
     <div className="w4-graph"><div className="w4-panel-head"><span>Jozi Stories / Episode 04</span><span>Illustrative project map</span></div><StoryMap/><p className="w4-footnote">Trace an output back to the sample recording. Statuses are illustrative.</p></div>
    </div>
   </div>
  </section>
  <section className="w4-section" id="makers">
   <div className="w4-inner">
    <header className="w4-section-head"><div><span className="w4-index">02 / FOR CREATORS</span><h2>Different work. One creative home.</h2></div><p>Choose what you make to explore the workflows we are building for you.</p></header>
    <div className="w4-maker">
     <div className="w4-maker-tabs" role="group" aria-label="Creator type">{makers.map((m,i)=><button key={m.id} type="button" aria-pressed={maker===m.id} onClick={()=>setMaker(m.id)}>{audiences[i]}</button>)}</div>
     <div className="w4-maker-body" aria-live="polite"><div><span className="w4-index">YOU BRING</span><h3>{selected.brings}</h3><p>{selected.pain}</p><Link href="/sign-in?mode=create" className="w4-text-link">Start a project <ArrowUpRight size={15}/></Link></div><div className="w4-maker-outputs"><span className="w4-index">POSSIBLE OUTPUTS</span><ul>{selected.gets.map((g,i)=><li key={g}><span className="w4-mono">0{i+1}</span>{g}</li>)}</ul><p className="w4-footnote">Workflow examples include planned capabilities; availability varies.</p></div></div>
    </div>
   </div>
  </section>
  <section className="w4-section w4-language" id="speak">
   <div className="w4-inner">
    <div className="w4-language-grid">
     <div><span className="w4-index">03 / LANGUAGE & ACCESS</span><h2>Keep your voice, in your words.</h2><p className="w4-section-intro">From sawubona to eish, language is part of the story. Compare sample captions without flattening names, slang or code-switching.</p>
      <div className="w4-lang-tabs" role="group" aria-label="Caption language">{([["src","As spoken"],["en","English"],["zu","isiZulu draft"]] as [CapMode,string][]).map(([k,label])=><button key={k} type="button" aria-pressed={mode===k} onClick={()=>setMode(k)}>{label}</button>)}</div>
      <p className="w4-footnote">Written sample captions, not a live translation. Language quality must be evaluated and reviewed by a speaker.</p>
     </div>
     <div className="w4-language-preview"><CaptionPlayer mode={mode}/></div>
    </div>
    <div className="w4-market-disclosure" id="markets">
     <div><h3>Explore language coverage</h3><p>See which models list particular languages, and where coverage is not confirmed.</p></div>
     <button type="button" className="w4-secondary" aria-expanded={explore} aria-controls="w4-market-content" onClick={()=>setExplore(v=>!v)}>{explore?"Close explorer":"Open market explorer"} <CaretDown size={16}/></button>
    </div>
    {explore&&<div id="w4-market-content" className="w4-market-content"><MarketMap/></div>}
   </div>
  </section>
  <section className="w4-section w4-access" aria-labelledby="access-heading"><div className="w4-inner">
   <header className="w4-section-head"><div><span className="w4-index">04 / BUILT FOR REAL CONDITIONS</span><h2 id="access-heading">Create where you are.</h2></div><p>Less friction between your phone, your workspace and the people you work with.</p></header>
   <div className="w4-features">{features.map(f=><article key={f.title}><f.icon size={26}/><h3>{f.title}</h3><p>{f.body}</p></article>)}</div>
  </div></section>
  <section className="w4-section" id="price"><div className="w4-inner">
   <header className="w4-section-head"><div><span className="w4-index">05 / PRICING</span><h2>Start with the essentials.</h2></div><p>Proposed launch pricing. Usage allowances and final plan features are subject to cost testing.</p></header>
   <div className="w4-plans">{plans.map((p,i)=><article key={p.name}><h3>{p.name}</h3><p className="w4-price">{p.price}<small>{i?" / month":""}</small></p><p>{p.line}</p><Link href="/sign-in?mode=create" className={i===0?"w4-primary":"w4-secondary"}>{i===0?"Try IZWI AI":"Explore IZWI AI"} <ArrowRight size={15}/></Link></article>)}</div>
   <p className="w4-footnote">Concept pricing; no payment is taken from this page.</p>
  </div></section>
  <footer className="w4-site-footer"><div className="w4-inner"><div className="w4-close"><div><span className="w4-index">YOUR NEXT STORY</span><h2>Your voice. Your work.</h2><p>Make something worth sharing.</p></div><Link href="/sign-in?mode=create" className="w4-primary">Try IZWI AI <ArrowRight size={18}/></Link></div><div className="w4-footer-nav"><Mark/><nav aria-label="Footer">{navLinks.map(l=><a href={"#"+l.id} key={l.id}>{l.label}</a>)}</nav><a href="#top" className="w4-back-top">Back to top <ArrowUp size={16}/></a></div><p className="w4-footer-legal">IZWI AI by Team Sonar. Concept preview; features introduced in stages.</p></div></footer>
 </main>
 );
}
