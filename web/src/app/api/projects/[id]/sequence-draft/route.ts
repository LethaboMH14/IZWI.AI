import {route,body} from "@/server/http";
import {requireCtx} from "@/server/guard";
import {readDraft,saveDraft,DraftIn} from "@/server/sequence-draft";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type P={id:string};
export const GET=route<P>(async(_req,{id})=>readDraft(await requireCtx(),id));
export const POST=route<P>(async(req,{id})=>saveDraft(await requireCtx(),id,await body(req,DraftIn)));
