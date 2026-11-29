import { z } from "zod";
import { all, one, tx } from "./db";
import { requireRole, projectOf, type Ctx } from "./guard";
import { fail } from "./http";
import { enqueue, publicJob } from "./jobs";
import { LIMITS } from "./env";

export const BatchIn=z.object({count:z.number().int().min(2).max(12)});
export function assembleBatch(ctx:Ctx,projectId:string,count:number){
 requireRole(ctx,["owner","admin","member"]);
 projectOf(ctx,projectId);
 return tx(()=>{
  const takes=all<{slot:number;total:number;bytes:number}>(`SELECT slot,total,bytes FROM batch_take WHERE project_id=? AND workspace_id=? ORDER BY slot`,projectId,ctx.workspaceId);
  if(takes.length!==count||takes.some((t,i)=>t.slot!==i||t.total!==count))fail(409,"Wait until all recordings have uploaded.");
  if(takes.reduce((sum,t)=>sum+t.bytes,0)>LIMITS.uploadBytes)fail(413,"The combined recordings exceed the project upload limit.");
  const existing=one<{id:string}>(`SELECT id FROM asset WHERE project_id=? AND kind='source'`,projectId);
  if(existing)fail(409,"This project already has an assembled recording.");
  return publicJob(enqueue({workspaceId:ctx.workspaceId,projectId,type:"assemble",input:{count},idempotencyKey:`assemble:${projectId}`,createdBy:ctx.userId}));
 });
}
