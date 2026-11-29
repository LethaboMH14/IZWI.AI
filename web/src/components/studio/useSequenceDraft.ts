"use client";
import {useEffect,useRef,useState} from "react";
import {api,ApiError} from "@/lib/api";
import type {Draft} from "@/server/sequence-draft";
type Value=Omit<Draft,"revision">;
const empty:Value={clipIds:[],preset:"small",look:"original",frame:"fit"};
export function useSequenceDraft(projectId:string){
 const [draft,setDraft]=useState<Value>(empty),[status,setStatus]=useState<"loading"|"saved"|"dirty"|"saving"|"error">("loading"),[error,setError]=useState("");
 const [loaded,setLoaded]=useState(false);
 const revision=useRef(0),pending=useRef(false),latest=useRef<Value>(empty);
 const url="/api/projects/"+encodeURIComponent(projectId)+"/sequence-draft";
 useEffect(()=>{
  let live=true;
  api<Draft>(url).then(({revision:r,...value})=>{if(live){revision.current=r;latest.current=value;setDraft(value);setLoaded(true);setStatus("saved");}}).catch(e=>{if(live){setError(e.message);setStatus("error");}});
  return()=>{live=false;};
 },[url]);
 const change=(value:Value)=>{latest.current=value;setDraft(value);setStatus("dirty");setError("");};
 const save=async()=>{
  if(!loaded||pending.current||status==="loading"||status==="saved")return status==="saved";
  pending.current=true;setStatus("saving");setError("");
  try{const response=await api<Draft>(url,{method:"POST",body:{...latest.current,revision:revision.current}});revision.current=response.revision;setStatus("saved");return true;}
  catch(e){setStatus("error");setError(e instanceof ApiError?e.message:"Draft could not be saved.");return false;}
  finally{pending.current=false;}
 };
 return {draft,status,error,change,save,loaded};
}
