export const CAPTION_STYLE_IDS=["auto","classic","pop","fade"] as const;
export type CaptionStyle=typeof CAPTION_STYLE_IDS[number];
export const CAPTION_STYLES:Record<CaptionStyle,{label:string;description:string}>={
 auto:{label:"Word highlight",description:"Timed words turn gold where timing is available."},
 classic:{label:"Classic",description:"Steady white subtitles with a dark outline."},
 pop:{label:"Soft pop",description:"Each caption grows gently into place."},
 fade:{label:"Soft fade",description:"Each caption fades in and out."},
};
export function captionStyle(value:unknown):CaptionStyle{
 return CAPTION_STYLE_IDS.find(id=>id===value)??"auto";
}
