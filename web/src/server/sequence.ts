import {z} from "zod";
import {one} from "./db";
import {TRANSITION_IDS} from "../lib/sequence-transition";
export const SequencePart=z.object({id:z.string(),title:z.string(),startMs:z.number().int().min(0),endMs:z.number().int().min(1000)});
export const SequenceSnapshot=z.object({sourceId:z.string(),parts:z.array(SequencePart).min(2).max(12),transition:z.enum(TRANSITION_IDS).optional()}).superRefine((s,c)=>{
 if(s.parts.some(p=>p.endMs-p.startMs<1000)||s.parts.reduce((n,p)=>n+p.endMs-p.startMs,0)>120000)c.addIssue({code:"custom",message:"Sequence must contain 2-12 scenes, each at least one second, up to 120 seconds total."});
});
export type Sequence= z.infer<typeof SequenceSnapshot>;
export function bounds(s:Sequence){return {startMs:Math.min(...s.parts.map(p=>p.startMs)),endMs:Math.max(...s.parts.map(p=>p.endMs)),durationMs:s.parts.reduce((n,p)=>n+p.endMs-p.startMs,0)};}
export function readSequence(input:unknown){const p=SequenceSnapshot.safeParse(input);return p.success?p.data:null;}
export function sourceMatches(s:Sequence,ws:string,projectId:string){
 const a=one<{id:string;duration_ms:number|null;mime:string}>(`SELECT id,duration_ms,mime FROM asset WHERE project_id=? AND workspace_id=? AND kind='source' ORDER BY created_at DESC LIMIT 1`,projectId,ws);
 return !!a&&a.id===s.sourceId&&a.mime.startsWith("video/")&&!!a.duration_ms&&bounds(s).endMs<=a.duration_ms;
}
