import {z} from "zod";
import {one,run,tx,now,parse} from "./db";
import {projectOf,requireRole,type Ctx} from "./guard";
import {fail} from "./http";
import {LOOK_IDS,FRAME_IDS} from "../lib/creative-look";
import {TRANSITION_IDS} from "../lib/sequence-transition";

export const DraftIn=z.object({clipIds:z.array(z.string().max(120)).max(12),preset:z.enum(["small","vertical","square","wide"]),look:z.enum(LOOK_IDS),frame:z.enum(FRAME_IDS),transition:z.enum(TRANSITION_IDS).optional(),revision:z.number().int().min(0)});
export type Draft=z.infer<typeof DraftIn>;
export function readDraft(ctx:Ctx,id:string):Draft{
 projectOf(ctx,id);
 const r=one<{data:string;revision:number}>(`SELECT data,revision FROM sequence_draft WHERE project_id=? AND workspace_id=? AND user_id=?`,id,ctx.workspaceId,ctx.userId);
 return r?DraftIn.parse({...parse<object>(r.data,{}),revision:r.revision}):{clipIds:[],preset:"small",look:"original",frame:"fit",revision:0};
}
export function saveDraft(ctx:Ctx,id:string,draft:Draft){
 requireRole(ctx,["owner","admin","member"]);
 projectOf(ctx,id);
 return tx(()=>{
  const old=readDraft(ctx,id);
  if(old.revision!==draft.revision)fail(409,"The draft changed on another device. Reload before saving again.");
  for(const clip of new Set(draft.clipIds))if(!one(`SELECT 1 FROM clip WHERE id=? AND project_id=? AND workspace_id=? AND status='kept'`,clip,id,ctx.workspaceId))fail(409,"A selected scene is no longer available. Remove it before saving.");
  const revision=old.revision+1;
  const data=JSON.stringify({...draft,revision});
  run(`INSERT INTO sequence_draft(project_id,workspace_id,user_id,data,revision,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(project_id,user_id) DO UPDATE SET data=excluded.data,revision=excluded.revision,updated_at=excluded.updated_at`,id,ctx.workspaceId,ctx.userId,data,revision,now());
  return {...draft,revision};
 });
}
