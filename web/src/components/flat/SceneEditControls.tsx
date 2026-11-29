"use client";
import {useRef,useState} from "react";
import {Scissors,Copy} from "@phosphor-icons/react";
import {api} from "@/lib/api";
import {formatTime} from "@/lib/timecode";
import {useProject,useProjectStore,usePlayhead,usePlayheadStore} from "@/components/workspace/ProjectProvider";
export function SceneEditControls(){
 const store=useProjectStore(),ph=usePlayheadStore();
 const selection=useProject(s=>s.selection),clips=useProject(s=>s.state.clips),readOnly=useProject(s=>s.readOnly.value);
 const ms=usePlayhead(s=>Math.round(s.ms));
 const scene=selection.length===1?clips.find(c=>c.id===selection[0]&&c.status!=="dropped"):undefined;
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const guard=useRef(false);
 const canSplit=!!scene&&ms-scene.startMs>=1000&&scene.endMs-ms>=1000;
 const apply=async(operation:"split"|"duplicate")=>{
   if(!scene||busy||guard.current||readOnly||(operation==="split"&&!canSplit))return;
   guard.current=true;setBusy(true);setError(false);setMessage("");
   try{
    const s=store.getState(),atMs=Math.round(ph.getState().ms);
    const result=await s.mutate("clip:"+scene.id,signal=>api<{id:string;startMs:number}>("/api/projects/"+encodeURIComponent(s.id)+"/scene-edit",{method:"POST",body:{operation,clipId:scene.id,expectVersion:scene.version,expectUpdatedAt:scene.updatedAt,...(operation==="split"?{atMs}:{})},signal}));
    store.getState().select([result.id]);ph.getState().seekTo(result.startMs);
    setMessage(operation==="split"?"Scene split into two parts.":"Scene copied.");
   }catch(e){setError(true);setMessage(e instanceof Error?e.message:"Edit failed.");}finally{guard.current=false;setBusy(false);}
 };
 return <div className="fs-scene-tools">
   <div className="fs-scene-tools-main"><div className="fs-scene-tools-info"><b>Scene editing</b><small>{scene?formatTime(ms)+" | "+(canSplit?"Ready to split":"Leave 1s on both sides"):"Select one scene to edit"}</small></div>
   <div className="fs-scene-tools-actions"><button type="button" disabled={readOnly||busy||!canSplit} onClick={()=>void apply("split")}><Scissors size={16} aria-hidden="true"/>Split at playhead</button><button type="button" disabled={readOnly||busy||!scene} onClick={()=>void apply("duplicate")}><Copy size={16} aria-hidden="true"/>Duplicate</button></div></div>
   {scene&&canSplit&&<small className="fs-scene-tools-note">Splitting updates the scene and invalidates previous unposted renders.</small>}
   {message&&<p className={error?"fs-error":"fs-scene-tools-note"} role={error?"alert":"status"}>{message}</p>}
 </div>;
}
