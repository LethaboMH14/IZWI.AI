import "./helpers/testdb";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {openTestDb,closeTestDb,type Db} from "./helpers/testdb";
let db:Db;
let limit:typeof import("../src/server/ratelimit");
beforeAll(async()=>{db=await openTestDb();limit=await import("../src/server/ratelimit");});
afterAll(()=>closeTestDb(db));
describe("persistent fixed-window rate limits",()=>{
 it("blocks extra requests within a window and resets at its documented boundary",()=>{
  const start=Date.UTC(2026,10,29,12,0,0);
  const clock=vi.spyOn(Date,"now").mockReturnValue(start+1000);
  try{
   for(let i=0;i<10;i++)limit.rateLimit("test:minute",10,60000);
   clock.mockReturnValue(start+59000);
   expect(()=>limit.rateLimit("test:minute",10,60000)).toThrow(limit.RateLimitError);
   expect(()=>limit.rateLimit("test:minute",10,60000)).toThrow("Too many requests");
   limit.rateLimit("test:separate",10,60000);
   clock.mockReturnValue(start+60000);
   expect(()=>limit.rateLimit("test:minute",10,60000)).not.toThrow();
  }finally{clock.mockRestore()}
 });
});
