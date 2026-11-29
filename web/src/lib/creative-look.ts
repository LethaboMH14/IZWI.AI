// A closed catalogue: never send user-supplied filter strings to FFmpeg.
export const LOOK_IDS = ["original","cinema","mono","vivid"] as const;
export type LookId = typeof LOOK_IDS[number];
export const FRAME_IDS = ["fit","fill"] as const;
export type FrameId = typeof FRAME_IDS[number];
export const LOOKS: Record<LookId,{label:string;description:string;css:string;filter:string}> = {
 original:{label:"Original",description:"Keep source colours",css:"none",filter:""},
 cinema:{label:"Cinema",description:"Muted colour, richer contrast",css:"saturate(.78) contrast(1.12) brightness(.97)",filter:"eq=saturation=0.78:contrast=1.12:brightness=-0.02"},
 mono:{label:"Monochrome",description:"Black and white",css:"grayscale(1) contrast(1.05)",filter:"hue=s=0,eq=contrast=1.05"},
 vivid:{label:"Vivid",description:"Stronger colour and contrast",css:"saturate(1.3) contrast(1.06)",filter:"eq=saturation=1.3:contrast=1.06"},
};
export const FRAMES: Record<FrameId,{label:string;description:string}> = {
 fit:{label:"Fit",description:"Keep the whole frame with blurred edges"},
 fill:{label:"Fill",description:"Centre crop to fill the output"},
};
export function creativeLook(value:unknown):LookId {
 return LOOK_IDS.find(x=>x===value)??"original";
}
export function creativeFrame(value:unknown):FrameId {
 return FRAME_IDS.find(x=>x===value)??"fit";
}
