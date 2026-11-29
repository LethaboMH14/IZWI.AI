"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ArrowCounterClockwise, Cube, Monitor, Play, Pause } from "@phosphor-icons/react";

type Props={onFallback:()=>void};
export function CinematicHero({onFallback}:Props){
 const host=useRef<HTMLDivElement>(null);
 const view=useRef<"angle"|"front">("angle");
 const request=useRef<()=>void>(()=>{});
 const fail=useRef(onFallback);
 const [angle,setAngle]=useState<"angle"|"front">("angle");
 const [playing,setPlaying]=useState(false); const [message,setMessage]=useState(""); const control=useRef<()=>void>(()=>{});
 useEffect(()=>{fail.current=onFallback},[onFallback]);
 useEffect(()=>{
  const el=host.current;if(!el)return;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"});}catch{fail.current();return;}
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color("#e6dfd1");
  const camera=new THREE.PerspectiveCamera(34,1,.1,40);
  const product=new THREE.Group();scene.add(product);
  const material=(color:string,roughness=.65,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const charcoal=material("#292927",.43,.25), black=material("#151615",.54,.1), silver=material("#797873",.35,.55), gold=material("#b18445",.42,.58), desk=material("#a88d6d",.92), wall=material("#c5ad8d",.95);
  const box=(parent:THREE.Object3D,w:number,h:number,depth:number,x:number,y:number,z:number,m:THREE.Material,r=.04)=>{
   const o=new THREE.Mesh(new RoundedBoxGeometry(w,h,depth,2,Math.min(r,w/3,h/3,depth/3)),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
  };
  const plane=(parent:THREE.Object3D,w:number,h:number,x:number,y:number,z:number,m:THREE.Material)=>{
   const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);o.position.set(x,y,z);parent.add(o);return o;
  };
  const loader=new THREE.TextureLoader();const textures:THREE.Texture[]=[];
  let disposed=false,raf=0,visible=true,last=0;let mx=0,my=0;
  const queue=()=>{if(!disposed&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(frame)};
  const tex=(url:string)=>{const t=loader.load(url,()=>queue(),undefined,()=>queue());t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textures.push(t);return t};
  const screen=tex("/img/hero-studio-screen.jpg"),phone=tex("/video/creative-demo/vertical.jpg");
  const photo=tex("/img/naledi-wide.jpg");
  const imageMaterial=(map:THREE.Texture)=>new THREE.MeshBasicMaterial({map,toneMapped:false});
  // A broad solid work surface and a quiet cyclorama, not a floating UI.
  box(scene,24,.25,19,0,-.15,0,desk,.06);
  const backdrop=plane(scene,28,15,0,5,-5.7,wall);backdrop.receiveShadow=true;
  const shadeCanvas=document.createElement("canvas");shadeCanvas.width=256;shadeCanvas.height=256;const ctx=shadeCanvas.getContext("2d")!;const gradient=ctx.createRadialGradient(128,128,8,128,128,128);gradient.addColorStop(0,"rgba(37,23,12,.42)");gradient.addColorStop(.5,"rgba(37,23,12,.18)");gradient.addColorStop(1,"rgba(37,23,12,0)");ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);const shade=new THREE.CanvasTexture(shadeCanvas);textures.push(shade);const shadowMat=new THREE.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,toneMapped:false});for(const [x,z,w,h] of [[-.42,.65,6.4,4.0],[2.8,.42,2.2,1.8],[-3.16,.06,1.3,1.5]]){const soft=plane(scene,w,h,x,.006,z,shadowMat);soft.rotation.x=-Math.PI/2;}
  // Physical laptop: bevelled aluminium chassis, individual keys, trackpad, display hinge.
  const laptop=new THREE.Group();laptop.position.set(-.42,0,.05);product.add(laptop);
  box(laptop,5.1,.15,2.75,0,.10,.65,silver,.07);
  box(laptop,4.99,.035,2.64,0,.194,.65,charcoal,.016);
  box(laptop,4.36,.028,1.16,0,.224,.27,black,.01);
  const keys=new THREE.InstancedMesh(new RoundedBoxGeometry(.25,.033,.16,1,.01),material("#383a38",.8),75);
  const keyMatrix=new THREE.Matrix4();for(let i=0;i<75;i++){const row=Math.floor(i/15),col=i%15;keyMatrix.makeTranslation((col-7)*.282,.25,-.12+row*.202);keys.setMatrixAt(i,keyMatrix);}keys.castShadow=true;laptop.add(keys);
  box(laptop,1.65,.012,.67,0,.22,1.36,material("#545653",.65),.01);
  box(laptop,.58,.028,.026,0,.19,2.04,black,.008);
  box(laptop,4.8,.12,.12,0,.22,-.65,black,.05);
  const lid=new THREE.Group();lid.position.set(0,.25,-.67);lid.rotation.x=-.10;laptop.add(lid);
  box(lid,5.04,3.06,.14,0,1.54,0,charcoal,.065);
  box(lid,4.92,2.95,.035,0,1.54,.082,black,.025);
  plane(lid,4.72,2.80,0,1.54,.105,imageMaterial(screen));
  const webcam=new THREE.Mesh(new THREE.SphereGeometry(.025,12,8),black);webcam.position.set(0,2.977,.112);lid.add(webcam);
  // Mobile deliverable on a desk stand, showing the real portrait render.
  const handset=new THREE.Group();handset.position.set(2.8,0,.42);handset.rotation.y=-.13;product.add(handset);
  box(handset,1.37,.13,1.05,0,.075,0,charcoal,.05);
  const device=new THREE.Group();device.position.set(0,.15,0);device.rotation.x=-.14;handset.add(device);
  box(device,1.15,2.13,.15,0,1.065,0,charcoal,.07);
  box(device,1.09,2.04,.025,0,1.065,.083,black,.02);
  const phoneMaterial=imageMaterial(phone);plane(device,.98,1.742,0,1.085,.10,phoneMaterial);
  const clip=document.createElement("video");clip.src="/video/creative-demo/vertical.mp4";clip.preload="none";clip.muted=true;clip.loop=true;clip.playsInline=true;const liveTexture=new THREE.VideoTexture(clip);liveTexture.colorSpace=THREE.SRGBColorSpace;textures.push(liveTexture);let live=false;const stopVideo=()=>{clip.pause();live=false;phoneMaterial.map=phone;phoneMaterial.needsUpdate=true;setPlaying(false);queue();};control.current=()=>{if(live){stopVideo();return;}setMessage("");void clip.play().then(()=>{if(disposed){clip.pause();return;}live=true;phoneMaterial.map=liveTexture;phoneMaterial.needsUpdate=true;setPlaying(true);queue();}).catch(()=>{if(!disposed)setMessage("Preview could not play. Open the interactive studio instead.");});};
  box(device,.32,.045,.012,0,2.03,.105,black,.008);
  // A printed source contact sheet and physical recorder, anchors for the story's inputs.
  const print=new THREE.Group();print.position.set(-2.55,.035,2.45);print.rotation.y=.22;product.add(print);
  box(print,1.65,.035,1.08,0,0,0,material("#f2ece1"),.009);
  const pic=plane(print,1.48,.83,0,.022,-.018,imageMaterial(photo));pic.rotation.x=-Math.PI/2;
  const recorder=new THREE.Group();recorder.position.set(-3.16,.01,.06);recorder.rotation.y=.12;product.add(recorder);
  box(recorder,.55,.12,.95,0,.07,0,charcoal,.04);
  box(recorder,.38,.013,.32,0,.14,-.12,black,.005);
  for(let i=0;i<5;i++)box(recorder,.04,.012,.045,-.12+i*.06,.152,-.11+(i%2)*.03,gold,.003);
  const dial=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.04,24),silver);dial.position.set(0,.16,.22);recorder.add(dial);
  // A restrained cable of amber light runs through the scene, tying input to output.
  const cord=new THREE.CatmullRomCurve3([new THREE.Vector3(-3.1,.075,.55),new THREE.Vector3(-2.9,.08,1.55),new THREE.Vector3(-1.9,.08,2.2),new THREE.Vector3(.15,.08,2.34),new THREE.Vector3(2.1,.08,1.9),new THREE.Vector3(2.8,.08,.85)]);
  const cable=new THREE.Mesh(new THREE.TubeGeometry(cord,64,.018,6,false),gold);product.add(cable);
  const ambient=new THREE.HemisphereLight("#fff5e5","#696b68",1.45);scene.add(ambient);
  const key=new THREE.DirectionalLight("#fff0d6",3.1);key.position.set(-4,7,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-6;key.shadow.camera.right=6;key.shadow.camera.top=6;key.shadow.camera.bottom=-6;key.shadow.bias=-.0003;key.shadow.normalBias=.025;key.shadow.radius=4;scene.add(key);
  const rim=new THREE.DirectionalLight("#f9d6a3",1.7);rim.position.set(5,4,-4);scene.add(rim);
  const fill=new THREE.DirectionalLight("#e5ecf2",.7);fill.position.set(6,2,5);scene.add(fill);
  const current=new THREE.Vector3(3.1,3.7,10.0),aim=new THREE.Vector3(-.02,1.48,.55);
  function frame(now:number){raf=0;if(disposed||!visible||document.hidden)return;const delta=Math.min(.05,Math.max(.016,(now-last)/1000));last=now;
   const front=view.current==="front";const target=new THREE.Vector3((front?0:3.1)+(reduce.matches?0:mx*.65), (front?2.85:3.7)+(reduce.matches?0:my*.22),front?10.2:10.0);
   const dist=current.distanceTo(target);current.lerp(target,reduce.matches?1:1-Math.exp(-delta*8));camera.position.copy(current);camera.lookAt(aim);renderer.render(scene,camera);
   if((dist>.005&&!reduce.matches)||live)queue();
  }
  const size=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=camera.aspect<1.4?43:33;camera.updateProjectionMatrix();queue()};
  const move=(e:PointerEvent)=>{if(e.pointerType==="touch"||reduce.matches)return;const r=el.getBoundingClientRect();mx=(e.clientX-r.left)/r.width*2-1;my=-(e.clientY-r.top)/r.height*2+1;queue()};
  const leave=()=>{mx=0;my=0;queue()};
  const ro=new ResizeObserver(size);ro.observe(el);
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)queue();else{cancelAnimationFrame(raf);raf=0;if(live)stopVideo();}},{threshold:.05});io.observe(el);
  const lost=(e:Event)=>{e.preventDefault();fail.current()};
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;if(live)stopVideo();}else queue()};
  renderer.domElement.addEventListener("webglcontextlost",lost);el.addEventListener("pointermove",move);el.addEventListener("pointerleave",leave);document.addEventListener("visibilitychange",visibility);reduce.addEventListener("change",queue);
  request.current=queue;size();
  return()=>{disposed=true;control.current=()=>{};clip.pause();clip.removeAttribute("src");clip.load();request.current=()=>{};cancelAnimationFrame(raf);ro.disconnect();io.disconnect();el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",leave);document.removeEventListener("visibilitychange",visibility);reduce.removeEventListener("change",queue);renderer.domElement.removeEventListener("webglcontextlost",lost);const mats=new Set<THREE.Material>();const geos=new Set<THREE.BufferGeometry>();scene.traverse(o=>{if(o instanceof THREE.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();renderer.domElement.remove();};
 },[]);
 const change=(next:"angle"|"front")=>{view.current=next;setAngle(next);request.current()};
 return <div className="w4-cinema"><div className="w4-cinema-label"><span><Cube size={15}/> LIVE 3D PRODUCT VIEW</span><span>IZWI / CREATOR STUDIO</span></div><div ref={host} className="w4-cinema-canvas" role="img" aria-label="Three dimensional creative desk with IZWI AI on a laptop, a portrait video on a phone, source photograph and recorder"/><div className="w4-camera-controls"><span>Explore the studio</span><button type="button" className="w4-scene-play" onClick={()=>control.current()} aria-pressed={playing}>{playing?<Pause size={16} weight="fill"/>:<Play size={16} weight="fill"/>}{playing?"Pause clip":"Play clip"}</button><div role="group" aria-label="Camera angle"><button type="button" aria-pressed={angle==="angle"} onClick={()=>change("angle")}><Cube size={16}/> Perspective</button><button type="button" aria-pressed={angle==="front"} onClick={()=>change("front")}><Monitor size={16}/> Front</button><button type="button" onClick={()=>change("angle")} aria-label="Reset camera"><ArrowCounterClockwise size={16}/></button></div></div>{message&&<p className="w4-fallback-note" role="alert">{message}</p>}</div>;
}
