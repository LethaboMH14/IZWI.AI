export const TRANSITION_IDS=["cut","dip250","dip500"] as const;
export type TransitionId=typeof TRANSITION_IDS[number];
export const TRANSITIONS:Record<TransitionId,{label:string;ms:number}>={
 cut:{label:"Hard cut",ms:0},
 dip250:{label:"Dip to black (0.5s)",ms:250},
 dip500:{label:"Dip to black (1s)",ms:500}
};
export function fadeForPart(transition:TransitionId|undefined,index:number,count:number,durationMs:number){
 const ms=Math.min(TRANSITIONS[transition??"cut"].ms,Math.floor(durationMs/2));
 return {fadeInMs:index>0?ms:0,fadeOutMs:index<count-1?ms:0};
}
