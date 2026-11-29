"use client";
import {useState} from "react";
import {ArrowUp,ArrowDown,Plus,X} from "@phosphor-icons/react";
import {clock} from "@/lib/format";
import {useFrame} from "@/lib/frames";
import {LOOK_IDS,LOOKS,type LookId,type FrameId} from "@/lib/creative-look";
import {Err,useAct} from "./parts";
import {useSequenceDraft} from "./useSequenceDraft";
import {TRANSITION_IDS,TRANSITIONS,type TransitionId} from "@/lib/sequence-transition";
import type {TabProps} from "./types";
function SequenceFrame({proxy,start,end}:{proxy:string|undefined;start:number;end:number}){
 const frame=useFrame(proxy,start+Math.min(500,Math.floor((end-start)/2)));
 // eslint-disable-next-line @next/next/no-img-element -- browser-extracted same-origin frame
 return frame?<img src={frame} alt="" data-scene-frame="true"/>:null;
}
export function SequenceBuilder({state,refresh}:Pick<TabProps,"state"|"refresh">){
 const kept=state.clips.filter(c=>c.status==="kept");
 const {draft,status,error:saveError,change,save,loaded}=useSequenceDraft(state.project.id);
 const {preset,look,frame}=draft;
 const [pick,setPick]=useState(""),[result,setResult]=useState("");
 const entries=draft.clipIds.map((id,i)=>({id,key:id+":"+draft.clipIds.slice(0,i).filter(x=>x===id).length}));
 const editOrder=(ids:string[])=>change({...draft,clipIds:ids});
 const {act,busy,error}=useAct(refresh);
 const chosen=entries.map(e=>({...e,clip:kept.find(c=>c.id===e.id)})),duration=chosen.reduce((sum,e)=>sum+(e.clip?e.clip.endMs-e.clip.startMs:0),0);
 const canRender=chosen.length>=2&&chosen.every(e=>e.clip)&&duration<=120000;
 const move=(i:number,delta:number)=>{const copy=[...draft.clipIds];[copy[i],copy[i+delta]]=[copy[i+delta],copy[i]];editOrder(copy);};
 const queue=async()=>{setResult("");if(!(await save()))return;const r=await act<{blocked:boolean;reason:string|null}>("sequence","POST","/api/projects/"+state.project.id+"/sequence-output",{clipIds:entries.map(e=>e.id),preset,look,frame,transition:draft.transition??"cut"});if(r)setResult(r.blocked?r.reason??"Waiting on rights.":"Sequence queued. See Your renders.");};
 if(!state.source?.mime.startsWith("video/"))return null;
 return <section className="st-card seq-builder" aria-labelledby="seq-title">
 <div className="seq-heading"><div><h2 id="seq-title">Sequence builder</h2><p className="st-intro">Arrange kept scenes into one video.</p></div><span className="seq-duration">{clock(duration)}</span></div>
 <div className="seq-save-row"><span className="seq-save-state" role="status">{status==="loading"?"Loading saved draft...":status==="saving"?"Saving draft...":status==="saved"?"Draft saved":status==="dirty"?"Unsaved changes":"Draft not saved"}</span><button className="btn btn-sm btn-quiet" type="button" disabled={!loaded||status==="saving"||status==="saved"||!!busy} onClick={()=>void save()}>Save draft</button></div>{saveError&&<p role="alert" className="st-err">{saveError}</p>}
 <fieldset className="seq-fields" disabled={!loaded||status==="saving"||!!busy}><div className="seq-rail" aria-label="Ordered sequence">{chosen.map((e,i)=><div key={e.key} className="seq-tile" style={{flexGrow:Math.max(1,e.clip?(e.clip.endMs-e.clip.startMs)/1000:1)}}>{e.clip&&<SequenceFrame proxy={state.proxy?.id} start={e.clip.startMs} end={e.clip.endMs}/>}<span>{i+1}</span><b>{e.clip?.title??"Removed scene"}</b></div>)}{!chosen.length&&<p>Add scenes to begin.</p>}</div>
 <div className="seq-add"><label className="sr-only" htmlFor="seq-scene">Scene to add</label><select id="seq-scene" value={pick} onChange={e=>setPick(e.target.value)}><option value="">Choose a kept scene</option>{kept.map(c=><option key={c.id} value={c.id}>{c.title} ({clock(c.endMs-c.startMs)})</option>)}</select><button type="button" className="btn btn-sm" disabled={!kept.some(c=>c.id===pick)||entries.length>=12||!!busy} onClick={()=>editOrder([...draft.clipIds,pick])}><Plus size={16}/> Add scene</button></div>
 <ol className="seq-list">{chosen.map((e,i)=><li key={e.key}><span className="seq-number">{i+1}</span><div className="seq-label"><b>{e.clip?.title??"Scene no longer kept"}</b><small>{e.clip?clock(e.clip.startMs)+" - "+clock(e.clip.endMs):"Remove or replace"}</small></div><button type="button" aria-label={"Move scene "+(i+1)+" up"} disabled={i===0||!!busy} onClick={()=>move(i,-1)}><ArrowUp size={17}/></button><button type="button" aria-label={"Move scene "+(i+1)+" down"} disabled={i===chosen.length-1||!!busy} onClick={()=>move(i,1)}><ArrowDown size={17}/></button><button type="button" aria-label={"Remove scene "+(i+1)} disabled={!!busy} onClick={()=>editOrder(draft.clipIds.filter((_,index)=>index!==i))}><X size={16}/></button></li>)}</ol>
 <div className="seq-options"><label>Format<select aria-label="Format" value={preset} onChange={e=>change({...draft,preset:e.target.value as typeof preset})}><option value="small">Small vertical</option><option value="vertical">9:16 vertical</option><option value="square">1:1 square</option><option value="wide">16:9 wide</option></select></label><label>Colour<select aria-label="Colour" value={look} onChange={e=>change({...draft,look:e.target.value as LookId})}>{LOOK_IDS.map(id=><option key={id} value={id}>{LOOKS[id].label}</option>)}</select></label><label>Framing<select aria-label="Framing" value={frame} onChange={e=>change({...draft,frame:e.target.value as FrameId})}><option value="fit">Fit whole frame</option><option value="fill">Fill centre crop</option></select></label></div>
 <div className="seq-transition"><label htmlFor="seq-transition">Between scenes</label><select id="seq-transition" value={draft.transition??"cut"} onChange={e=>change({...draft,transition:e.target.value as TransitionId})}>{TRANSITION_IDS.map(id=><option key={id} value={id}>{TRANSITIONS[id].label}</option>)}</select><small>{draft.transition&&draft.transition!=="cut"?"Video fades through black with matching audio fades. Total duration stays the same.":"Direct cut between scenes."}</small></div>
 <p className="st-meta">2-12 scenes, up to 120 seconds. Source audio, no burned captions. Save draft before leaving to resume on any signed-in device. Rendering also saves the draft. Rights checks include the entire source interval spanned by the sequence.</p>
 <button type="button" className="btn btn-gold" disabled={!canRender||!!busy} onClick={()=>void queue()}>{busy?"Queuing...":"Render sequence"}</button>
 </fieldset>{result&&<p role="status" className="st-note seq-render-result">{result}</p>}<Err error={error}/>
 </section>;
}
