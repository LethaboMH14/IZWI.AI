import {describe,expect,it} from "vitest";
import {toASS,type CapLine} from "../src/server/captions";
import {captionStyle} from "../src/lib/caption-style";
const line:CapLine={startMs:1000,endMs:3000,text:"Tell your story.",words:[{w:"Tell",s:1000,e:1400},{w:"your",s:1400,e:1900},{w:"story.",s:1900,e:3000}]};
const opts={width:720,height:1280,font:"Archivo Black",karaoke:true};
describe("caption motion",()=>{
 it("uses existing word timing by default",()=>expect(toASS([line],opts)).toContain("{\\k40}Tell"));
 it("renders white classic captions without karaoke",()=>{const a=toASS([line],{...opts,style:"classic"});expect(a).toContain("{\\1c&HFFFFFF&}Tell your story.");expect(a).not.toContain("\\k40");});
 it("creates bounded pop and fade animations",()=>{expect(toASS([line],{...opts,style:"pop"})).toContain("\\t(0,180,\\fscx100\\fscy100)");expect(toASS([{...line,endMs:1150}],{...opts,style:"fade"})).toContain("\\fad(50,50)");});
 it("falls back to white for untimed text and rejects arbitrary style names",()=>{expect(toASS([{...line,words:[]}],opts)).toContain("{\\1c&HFFFFFF&}");expect(captionStyle("arbitrary")).toBe("auto");});
});
