"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowsLeftRight, FilmStrip, DeviceMobile, CircleHalf, Play, Pause } from "@phosphor-icons/react";
import "@/app/w4-creative.css";

const variants = [
  { id:"cinematic", label:"Cinema", icon:FilmStrip, ratio:"16:9", size:"960 × 540", title:"Give the story a cinematic frame.", operations:["Wide-screen crop","Warm colour grade","Letterbox"], detail:"A wider composition, warm highlights and restrained saturation." },
  { id:"vertical", label:"Social", icon:DeviceMobile, ratio:"9:16", size:"432 × 768", title:"Reframe for the phone.", operations:["Centre crop","Portrait resize","MP4 encoding"], detail:"A vertical version of the same source, without stretching the image." },
  { id:"monochrome", label:"Editorial", icon:CircleHalf, ratio:"1:1", size:"540 × 540", title:"Make the image about expression.", operations:["Square crop","Monochrome","Contrast adjustment"], detail:"A black-and-white editorial treatment with a tighter frame." },
] as const;

const folder="/video/creative-demo/";
export function CreativeShowcase(){
  const [selected,setSelected]=useState(0);
  const [original,setOriginal]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [error,setError]=useState("");
  const video=useRef<HTMLVideoElement>(null);
  const target=useRef(0);
  const v=variants[selected];
  const name=original?"original":v.id;
  const reset=(next:number,raw:boolean)=>{
    if(video.current){target.current=video.current.currentTime;video.current.pause();}
    setPlaying(false);setError("");setSelected(next);setOriginal(raw);
  };
  const play=async()=>{
    const el=video.current;if(!el)return;
    if(!el.paused){el.pause();return;}
    try{if(el.ended)el.currentTime=0;await el.play();}catch{setError("Playback could not start. Try again or download the sample.");}
  };
  const seek=(n:number)=>{if(video.current){video.current.currentTime=n;target.current=n;}setTime(n);};
  return <section className="w4-creative" id="creative" aria-labelledby="creative-title">
    <div className="w4-inner">
      <header className="w4-section-head">
        <div><span className="w4-index">THE CREATIVE LAB / SAMPLE</span><h2 id="creative-title">Same source. Different creative direction.</h2></div>
        <p>Explore actual rendered transformations of an eight-second sample. Switch between the original and the finished edit.</p>
      </header>
      <div className="creative-console">
        <div className="creative-stage">
          <div className="creative-top"><span><FilmStrip size={17}/> JOZI STORIES / SAMPLE 01</span><span>{original?"SOURCE":"RENDERED EDIT"}</span></div>
          <div className="creative-monitor">
            <video key={name} ref={video} src={folder+name+".mp4"} poster={folder+name+".jpg"} preload="none" playsInline muted aria-label={original?"Original silent sample":"Silent "+v.label+" edit"}
              onLoadedMetadata={e=>{e.currentTarget.currentTime=Math.min(target.current,e.currentTarget.duration||8);}}
              onTimeUpdate={e=>setTime(e.currentTarget.currentTime)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setError("The sample video could not load.")}/>
            <span className="creative-monitor-tag">{original?"ORIGINAL / 16:9":v.label.toUpperCase()+" / "+v.ratio}</span>
          </div>
          <div className="creative-transport">
            <button type="button" onClick={()=>void play()} aria-label={playing?"Pause creative sample":"Play creative sample"}>{playing?<Pause weight="fill" size={20}/>:<Play weight="fill" size={20}/>}</button>
            <span className="creative-time">00:{Math.floor(time).toString().padStart(2,"0")}</span>
            <input type="range" min={0} max={8} step={0.1} value={time} onChange={e=>seek(Number(e.target.value))} aria-label="Seek creative sample"/>
            <span className="creative-time">00:08</span>
          </div>
          {error&&<p className="creative-error" role="alert">{error}</p>}
          <div className="creative-source-note">Silent sample · Fictional creator · 8 seconds</div>
        </div>
        <aside className="creative-inspector">
          <div className="creative-tabs" role="group" aria-label="Creative direction">{variants.map((x,i)=><button key={x.id} aria-pressed={selected===i} onClick={()=>reset(i,false)}><x.icon size={18}/>{x.label}</button>)}</div>
          <div className="creative-description" aria-live="polite"><span className="w4-index">EDIT / 0{selected+1}</span><h3>{v.title}</h3><p>{v.detail}</p><ol>{v.operations.map((op,i)=><li key={op}><span>0{i+1}</span>{op}</li>)}</ol></div>
          <div className="creative-compare" role="group" aria-label="Compare source and edit"><button aria-pressed={original} onClick={()=>reset(selected,true)}><ArrowsLeftRight size={15}/> Original</button><button aria-pressed={!original} onClick={()=>reset(selected,false)}>Finished edit</button></div>
          <div className="creative-export"><div><strong>{v.size}</strong><small>MP4 · {v.ratio} · 8s</small></div><a href={folder+v.id+".mp4"} download aria-label={"Download "+v.label+" sample"}><ArrowDown size={17}/> Download</a></div>
          <p className="creative-disclosure">Pre-rendered locally with FFmpeg. This showcase demonstrates editing operations, not live AI generation or multi-source editing.</p>
        </aside>
      </div>
    </div>
  </section>;
}
