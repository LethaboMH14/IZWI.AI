import "./helpers/testdb";
import {afterAll,beforeAll,expect,it} from "vitest";
import {openTestDb,closeTestDb,seedWorkspace,type Db} from "./helpers/testdb";
let db:Db,ctx:ReturnType<typeof seedWorkspace>,other:ReturnType<typeof seedWorkspace>,a:typeof import("../src/server/actions"),d:typeof import("../src/server/sequence-draft");
beforeAll(async()=>{
 db=await openTestDb();ctx=seedWorkspace(db,"org_draft","usr_draft","prj_draft");other=seedWorkspace(db,"org_draft_other","usr_draft_other","prj_draft_other");a=await import("../src/server/actions");d=await import("../src/server/sequence-draft");
 db.run(`INSERT INTO asset (id,workspace_id,project_id,kind,storage_key,filename,mime,bytes,duration_ms,meta,created_at) VALUES ('src_draft','org_draft','prj_draft','source','draft-source.mp4','source.mp4','video/mp4',12,8000,'{}',0)`);
},60000);
afterAll(()=>closeTestDb(db));
it("persists order and settings, rejects stale revisions and foreign scenes, and permits clearing",()=>{
 const c=a.createClip(ctx,"prj_draft",{title:"A",startMs:0,endMs:2000});
 const b=a.createClip(ctx,"prj_draft",{title:"B",startMs:2000,endMs:4000});
 const initial=d.readDraft(ctx,"prj_draft");
 expect(initial.revision).toBe(0);
 const saved=d.saveDraft(ctx,"prj_draft",{...initial,clipIds:[b.id,c.id,b.id],look:"mono",frame:"fill"});
 expect(saved.revision).toBe(1);expect(d.readDraft(ctx,"prj_draft")).toEqual(saved);
 expect(()=>d.saveDraft(ctx,"prj_draft",initial)).toThrow("another device");
 expect(()=>d.readDraft(other,"prj_draft")).toThrow("Not found");
 expect(()=>d.saveDraft(ctx,"prj_draft",{...saved,clipIds:["missing"]})).toThrow("no longer available");
 const cleared=d.saveDraft(ctx,"prj_draft",{...saved,clipIds:[]});
 expect(cleared.revision).toBe(2);expect(d.readDraft(ctx,"prj_draft").clipIds).toEqual([]);
});
