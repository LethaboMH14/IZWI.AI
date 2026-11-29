"use client";
import {useState,useRef} from "react";
import {useRouter} from "next/navigation";
import {ArrowUp,ArrowDown,FileVideo,X,CheckCircle} from "@phosphor-icons/react";
import {Uploader} from "./Uploader";
import {api,newKey} from "@/lib/api";
import {bytes} from "@/lib/format";

export function BatchImport({files:initial,kind,title,onCancel}:{files:File[];kind:string;title:string;onCancel:()=>void}){
 const [files,setFiles]=useState(initial),[id,setId]=useState(""),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[finished,setFinished]=useState(false);
 const key=useRef(newKey()),seal=useRef(newKey()),guard=useRef(false);
 const router=useRouter();
 const move=(i:number,d:number)=>setFiles(old=>{const a=[...old];[a[i],a[i+d]]=[a[i+d],a[i]];return a;});
 const start=async()=>{if(guard.current||files.length<2)return;guard.current=true;setBusy(true);setError("");try{const p=await api<{id:string}>("/api/projects",{method:"POST",key:key.current,body:{title:title.trim()||"Multi-take story",kind,spokenLanguage:"auto"}});setId(p.id);}catch(e){setError(e instanceof Error?e.message:"Could not start the story.");}finally{guard.current=false;setBusy(false);}};
 const assemble=async()=>{if(guard.current)return;guard.current=true;setBusy(true);setError("");try{await api("/api/projects/"+id+"/assemble",{method:"POST",key:seal.current,body:{count:files.length}});setFinished(true);router.push("/app/p/"+id);}catch(e){setError(e instanceof Error?e.message:"Could not start assembly.");}finally{guard.current=false;setBusy(false);}};
 return <section className="batch-import" aria-label="Ordered recording import">
  <header><div><h3>{id?"Uploading your recordings":"Arrange your recordings"}</h3><p>{files.length} videos · {bytes(files.reduce((s,f)=>s+f.size,0))}</p></div>{!id&&<button type="button" className="link" onClick={onCancel}>Cancel</button>}</header>
  <p className="batch-note">The recordings are assembled in this order into one editable sequence. Original files are retained. You can trim and select scenes from the assembled timeline.</p>
  <ol>{files.map((f,i)=><li key={f.name+"-"+f.lastModified+"-"+i}><span className="batch-file-icon">{id&&i<index?<CheckCircle size={22}/>:<FileVideo size={22}/>}</span><span className="batch-index">{String(i+1).padStart(2,"0")}</span><span className="batch-file-name"><b>{f.name}</b><small>{bytes(f.size)}{id?(i<index?" · Uploaded":i===index?" · Uploading":" · Queued"):""}</small></span>{!id&&<span className="batch-order"><button type="button" aria-label={"Move "+f.name+" up"} disabled={i===0||busy} onClick={()=>move(i,-1)}><ArrowUp size={17}/></button><button type="button" aria-label={"Move "+f.name+" down"} disabled={i===files.length-1||busy} onClick={()=>move(i,1)}><ArrowDown size={17}/></button><button type="button" aria-label={"Remove "+f.name} disabled={files.length<=2||busy} onClick={()=>setFiles(a=>a.filter((_,n)=>n!==i))}><X size={17}/></button></span>}</li>)}</ol>
  {error&&<p role="alert" className="form-err">{error}</p>}
  {!id?<button type="button" className="btn" onClick={()=>void start()} disabled={busy}>{busy?"Creating story...":"Import "+files.length+" recordings"}</button>:index<files.length?<Uploader key={index} projectId={id} file={files[index]} batchIndex={index} batchTotal={files.length} showNext={false} onDone={()=>setIndex(i=>i+1)}/>:<button type="button" className="btn" disabled={busy||finished} onClick={()=>void assemble()}>{busy||finished?"Opening studio...":"Assemble recordings and open studio"}</button>}
 </section>
}
