import {notFound,redirect} from "next/navigation";
import {pageCtx} from "@/server/guard";
import {one} from "@/server/db";
export const dynamic="force-dynamic";
const views={studio:"",spatial:"/spatial",room:"/room",protect:"/protect",publish:"/publish"} as const;
export default async function OpenStory({params,searchParams}:{params:Promise<{view:string}>;searchParams:Promise<{project?:string}>}){
 const {view}=await params;
 if(!Object.hasOwn(views,view))notFound();
 const ctx=await pageCtx(),{project}=await searchParams;
 const chosen=typeof project==="string"?one<{id:string}>(`SELECT id FROM project WHERE workspace_id=? AND id=?`,ctx.workspaceId,project):undefined;
 const row=chosen??one<{id:string}>(`SELECT id FROM project WHERE workspace_id=? ORDER BY updated_at DESC,id DESC LIMIT 1`,ctx.workspaceId);
 if(!row)redirect("/app?open="+view);
 redirect("/app/p/"+encodeURIComponent(row.id)+views[view as keyof typeof views]);
}
