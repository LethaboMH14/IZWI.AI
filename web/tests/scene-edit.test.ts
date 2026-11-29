import "./helpers/testdb";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {closeTestDb,openTestDb,seedWorkspace,type Db} from "./helpers/testdb";
let db:Db,ctx:ReturnType<typeof seedWorkspace>,other:ReturnType<typeof seedWorkspace>,a:typeof import("../src/server/actions");
beforeAll(async()=>{
 db=await openTestDb();ctx=seedWorkspace(db,"org_scene","usr_scene","prj_scene");other=seedWorkspace(db,"org_other","usr_other","prj_other");a=await import("../src/server/actions");
 db.run(`INSERT INTO asset (id,workspace_id,project_id,kind,storage_key,filename,mime,bytes,duration_ms,meta,created_at) VALUES ('src_scene','org_scene','prj_scene','source','scene-source.mp4','source.mp4','video/mp4',12,8000,'{}',0)`);
},60000);
afterAll(()=>closeTestDb(db));
const get=(id:string)=>db.one<{id:string;start_ms:number;end_ms:number;version:number;updated_at:number}>(`SELECT * FROM clip WHERE id=?`,id)!;
const input=(id:string)=>({clipId:id,expectVersion:get(id).version,expectUpdatedAt:get(id).updated_at});
describe("non-destructive scene edits",()=>{
 it("splits atomically and invalidates unposted renders",()=>{
  const c=a.createClip(ctx,"prj_scene",{title:"Test scene",startMs:0,endMs:6000});
  const o=a.createOutput(ctx,"prj_scene",{clipId:c.id,preset:"small",language:null,burn:false},null);
  const before=input(c.id);
  const right=a.editScene(ctx,"prj_scene",{...before,operation:"split",atMs:2500});
  expect([get(c.id).start_ms,get(c.id).end_ms,get(right.id).start_ms,get(right.id).end_ms]).toEqual([0,2500,2500,6000]);
  expect(db.one<{status:string}>(`SELECT status FROM output WHERE id=?`,o.id)?.status).toBe("failed");
  expect(()=>a.editScene(ctx,"prj_scene",{...before,operation:"split",atMs:2000})).toThrow("This scene changed");
  expect(db.one<{n:number}>(`SELECT COUNT(*) n FROM asset WHERE project_id='prj_scene'`)?.n).toBe(1);
 });
 it("rejects short ranges and cross-workspace access without changing the scene",()=>{
  const c=a.createClip(ctx,"prj_scene",{title:"Boundary",startMs:0,endMs:4000});
  expect(()=>a.editScene(ctx,"prj_scene",{...input(c.id),operation:"split",atMs:500})).toThrow("at least one second");
  expect(()=>a.editScene(other,"prj_scene",{...input(c.id),operation:"duplicate"})).toThrow("Not found");
  expect(get(c.id).end_ms).toBe(4000);
 });
 it("duplicates without modifying original range or version",()=>{
  const c=a.createClip(ctx,"prj_scene",{title:"Copy",startMs:1000,endMs:4000});
  const old=get(c.id),copy=a.editScene(ctx,"prj_scene",{...input(c.id),operation:"duplicate"});
  expect(copy.id).not.toBe(c.id);expect(get(c.id)).toEqual(old);
  expect([get(copy.id).start_ms,get(copy.id).end_ms]).toEqual([1000,4000]);
 });
});
