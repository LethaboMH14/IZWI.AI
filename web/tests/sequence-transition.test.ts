import {describe,expect,it} from "vitest";
import {fadeForPart} from "../src/lib/sequence-transition";
describe("sequence transitions",()=>{
 it("preserves the opening and closing frames and applies fades only to joins",()=>{
  expect(fadeForPart("dip500",0,3,2000)).toEqual({fadeInMs:0,fadeOutMs:500});
  expect(fadeForPart("dip500",1,3,2000)).toEqual({fadeInMs:500,fadeOutMs:500});
  expect(fadeForPart("dip500",2,3,2000)).toEqual({fadeInMs:500,fadeOutMs:0});
 });
 it("supports legacy sequences and the short fade",()=>{
  expect(fadeForPart(undefined,1,3,1000)).toEqual({fadeInMs:0,fadeOutMs:0});
  expect(fadeForPart("dip250",1,3,1000)).toEqual({fadeInMs:250,fadeOutMs:250});
  expect(fadeForPart("dip500",1,3,600)).toEqual({fadeInMs:300,fadeOutMs:300});
 });
});
