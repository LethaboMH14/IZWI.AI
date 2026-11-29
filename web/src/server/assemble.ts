import { rmSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { all, one, run, now, newId, tx } from "./db";
import { LIMITS, STORAGE } from "./env";
import { enqueue } from "./jobs";
import { ffmpeg, probe, ToolError } from "./media";
import { absPath, ensureDirFor, storageKey, sha256File } from "./storage";
import type { JobCtx } from "./pipeline";

type Take={slot:number;total:number;filename:string;storage_key:string;bytes:number};
export async function assembleJob(c:JobCtx){
 const ws=c.job.workspace_id, projectId=c.job.project_id!;
 const takes=all<Take>(`SELECT slot,total,filename,storage_key,bytes FROM batch_take WHERE workspace_id=? AND project_id=? ORDER BY slot`,ws,projectId);
 const count=Number(c.input.count);
 if(!Number.isInteger(count)||count<2||count>12||takes.length!==count||takes.some((t,i)=>t.slot!==i||t.total!==count))throw new ToolError("The import is incomplete.");
 if(takes.reduce((sum,t)=>sum+t.bytes,0)>LIMITS.uploadBytes)throw new ToolError("The import exceeds the project upload limit.");
 const dir=path.join(STORAGE,"tmp",c.job.id), key=storageKey(ws,projectId,`assembly-${c.job.id}.mp4`), file=absPath(key);
 const prior=one<{id:string}>(`SELECT id FROM asset WHERE workspace_id=? AND project_id=? AND storage_key=?`,ws,projectId,key);
 if(prior){enqueue({workspaceId:ws,projectId,type:"probe",input:{assetId:prior.id},idempotencyKey:`probe:${prior.id}`,dependsOn:c.job.id,createdBy:c.job.created_by});return {assetId:prior.id,count};}
 if(one(`SELECT 1 FROM asset WHERE workspace_id=? AND project_id=? AND kind='source'`,ws,projectId))throw new ToolError("This project already has a source.");
 ensureDirFor(path.join(dir,"x"));ensureDirFor(file);
 try{
  const probes=await Promise.all(takes.map(t=>probe(absPath(t.storage_key))));
  if(probes.some(p=>!p.hasVideo||!Number.isFinite(p.durationMs)||p.durationMs<1000))throw new ToolError("Each take must contain at least one second of video.");
  if(probes.reduce((s,p)=>s+p.durationMs,0)>LIMITS.sourceSeconds*1000)throw new ToolError("Combined recording exceeds the duration limit.");
  let elapsed=0;
  const manifest:{filename:string;slot:number;startMs:number;endMs:number;sha256:string;bytes:number}[]=[];
  for(let i=0;i<count;i++){
   const t=takes[i],p=probes[i],part=path.join(dir,`take-${i}.mp4`),duration=(p.durationMs/1000).toFixed(3);
   const args=["-threads","2","-i",absPath(t.storage_key)];
   if(!p.hasAudio)args.push("-f","lavfi","-i","anullsrc=r=48000:cl=stereo");
   args.push("-map","0:v:0","-map",p.hasAudio?"0:a:0":"1:a:0","-vf","scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p","-af","aresample=48000,apad","-t",duration,"-c:v","libx264","-threads","2","-filter_threads","1","-preset","veryfast","-crf","19","-c:a","aac","-ac","2","-ar","48000","-b:a","160k","-movflags","+faststart",part);
   await ffmpeg(args,{totalMs:p.durationMs,signal:c.signal,onProgress:x=>c.beat((i+x)/count*.9,`Preparing recording ${i+1} of ${count}`)});
   const actual=await probe(part);
   manifest.push({filename:t.filename,slot:i,startMs:elapsed,endMs:elapsed+actual.durationMs,sha256:await sha256File(absPath(t.storage_key)),bytes:t.bytes});elapsed+=actual.durationMs;
  }
  writeFileSync(path.join(dir,"sequence.txt"),takes.map((_,i)=>`file 'take-${i}.mp4'`).join("\n"));
  await ffmpeg(["-f","concat","-safe","1","-i","sequence.txt","-c","copy","-movflags","+faststart",file],{cwd:dir,totalMs:elapsed,signal:c.signal,onProgress:x=>c.beat(.9+x*.09,"Assembling timeline")});
  const p=await probe(file),hash=await sha256File(file),id=newId("ast");
  if(c.signal.aborted)throw new ToolError("Cancelled");
  tx(()=>{
   if(one(`SELECT 1 FROM asset WHERE project_id=? AND kind='source'`,projectId))throw new ToolError("This project already has a source.");
   run(`INSERT INTO asset(id,workspace_id,project_id,kind,storage_key,filename,mime,bytes,sha256,duration_ms,width,height,meta,created_at) VALUES(?,?,?,'source',?,'Assembled recording.mp4','video/mp4',?,?,?,?,?,?,?)`,id,ws,projectId,key,statSync(file).size,hash,p.durationMs,p.width,p.height,JSON.stringify({...p,takes:manifest}),now());
   enqueue({workspaceId:ws,projectId,type:"probe",input:{assetId:id},idempotencyKey:`probe:${id}`,dependsOn:c.job.id,createdBy:c.job.created_by});
   run(`UPDATE project SET updated_at=? WHERE id=?`,now(),projectId);
  });
  return {assetId:id,count,durationMs:p.durationMs};
 }catch(e){if(!one(`SELECT 1 FROM asset WHERE storage_key=?`,key))rmSync(file,{force:true});throw e;}finally{rmSync(dir,{recursive:true,force:true});}
}
