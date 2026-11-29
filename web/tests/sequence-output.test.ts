import "./helpers/testdb";
import {afterAll,beforeAll,expect,it} from "vitest";
import {openTestDb,closeTestDb,seedWorkspace,type Db} from "./helpers/testdb";
let db:Db,ctx:ReturnType<typeof seedWorkspace>,other:ReturnType<typeof seedWorkspace>,a:typeof import("../src/server/actions"),j:typeof import("../src/server/jobs");
beforeAll(async()=>{
 db=await openTestDb();ctx=seedWorkspace(db,"org_seq","usr_seq","prj_seq");other=seedWorkspace(db,"org_seq_other","usr_seq_other","prj_seq_other");a=await import("../src/server/actions");j=await import("../src/server/jobs");
 db.run(`INSERT INTO asset (id,workspace_id,project_id,kind,storage_key,filename,mime,bytes,duration_ms,meta,created_at) VALUES ('src_seq','org_seq','prj_seq','source','sequence-source.mp4','source.mp4','video/mp4',12,8000,'{}',0)`);
},60000);
afterAll(()=>closeTestDb(db));
const options={preset:"small",look:"original" as const,frame:"fit" as const};
it("stores ordered immutable source ranges, isolates licensing and blocks pending rights",()=>{
 const red=a.createClip(ctx,"prj_seq",{title:"Red",startMs:0,endMs:2000}),blue=a.createClip(ctx,"prj_seq",{title:"Blue",startMs:4000,endMs:6000});
 const o=a.createSequenceOutput(ctx,"prj_seq",{...options,clipIds:[blue.id,red.id,blue.id]},"repeat");
 expect(o.blocked).toBe(true);
 const row=db.one<{clip_id:string|null;job_id:string}>(`SELECT clip_id,job_id FROM output WHERE id=?`,o.id)!;
 expect(row.clip_id).toBeNull();
 const job=db.one<{input:string;status:string}>(`SELECT input,status FROM job WHERE id=?`,row.job_id)!;
 expect(JSON.parse(job.input).sequence.parts.map((p:{id:string})=>p.id)).toEqual([blue.id,red.id,blue.id]);
 expect(job.status).toBe("blocked");
 expect(a.createSequenceOutput(ctx,"prj_seq",{...options,clipIds:[blue.id,red.id]},"repeat").id).toBe(o.id);
 expect(j.retry(row.job_id,ctx.workspaceId)).toBe(false);
 a.declare(ctx,"prj_seq");
 expect(db.one<{status:string}>(`SELECT status FROM job WHERE id=?`,row.job_id)?.status).toBe("queued");
 a.updateClip(ctx,blue.id,{startMs:4500,endMs:6500});
 expect(db.one<{input:string}>(`SELECT input FROM job WHERE id=?`,row.job_id)?.input).toBe(job.input);
 expect(()=>a.createSequenceOutput(other,"prj_seq",{...options,clipIds:[red.id,blue.id]},null)).toThrow("Not found");
 expect(()=>a.createSequenceOutput(ctx,"prj_seq",{...options,clipIds:[red.id,"missing"]},null)).toThrow("Kept scene not found");
});
