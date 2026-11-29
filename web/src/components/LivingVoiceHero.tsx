"use client";
import {useEffect,useRef,useState} from "react";
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {ArrowCounterClockwise,Play,Pause,Waveform,FilmStrip,Scissors,PaperPlaneTilt} from "@phosphor-icons/react";
type Props={onFallback:()=>void};
const chapters=[{name:"Source",description:"A recording begins the story.",icon:Waveform},{name:"Edit",description:"The studio connects the footage and the edit.",icon:Scissors},{name:"Outputs",description:"One story, in different creative formats.",icon:PaperPlaneTilt}] as const;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(x:number)=>{x=clamp(x);return x*x*(3-2*x)};
export function LivingVoiceHero({onFallback}:Props){
 const host=useRef<HTMLDivElement>(null), action=useRef<(n:number)=>void>(()=>{}),playAction=useRef<()=>void>(()=>{});
 const failure=useRef(onFallback);useEffect(()=>{failure.current=onFallback},[onFallback]);
 const [chapter,setChapter]=useState(2),[playing,setPlaying]=useState(false),[status,setStatus]=useState("");
 useEffect(()=>{
  const node=host.current;if(!node)return;const el:HTMLDivElement=node;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:"low-power"});}catch{failure.current();return;}
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1:1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
  el.appendChild(renderer.domElement);
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(32,1,.1,50);
  const root=new THREE.Group();scene.add(root);
  scene.add(new THREE.HemisphereLight("#fff5e9","#77756c",2.4));
  const key=new THREE.DirectionalLight("#fff1dc",3.2);key.position.set(-4,6,5);scene.add(key);
  const rim=new THREE.DirectionalLight("#eac08a",1.5);rim.position.set(5,-2,-3);scene.add(rim);
  let dead=false,visible=true,raf=0,last=0,elapsed=0,draw=0,px=0,py=0,phase=reduce.matches?2:0,target=2,intro=!reduce.matches,live=false,lastChapter=2,gesture=0,clock=0;
  const queue=()=>{if(!dead&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(frame)};
  const loader=new THREE.TextureLoader(), textures:THREE.Texture[]=[];
  const tex=(url:string)=>{const t=loader.load(url,()=>queue(),undefined,()=>queue());t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textures.push(t);return t};
  const source=tex("/img/naledi-wide.jpg"), edit=tex("/img/hero-studio-screen.jpg"), portrait=tex("/video/creative-demo/vertical.jpg"), mono=tex("/video/creative-demo/monochrome.jpg");
  const frameMat=new THREE.MeshStandardMaterial({color:"#292a27",roughness:.38,metalness:.32});
  const paperMat=new THREE.MeshStandardMaterial({color:"#eee7d9",roughness:.83});
  const makeCard=(w:number,h:number,map:THREE.Texture,light=false)=>{
   const group=new THREE.Group();root.add(group);
   const body=new THREE.Mesh(new RoundedBoxGeometry(w,h,.12,3,.055),light?paperMat:frameMat);group.add(body);
   const screenMat=new THREE.MeshBasicMaterial({map,toneMapped:false});
   const panel=new THREE.Mesh(new THREE.PlaneGeometry(w-.12,h-.12),screenMat);panel.position.z=.067;group.add(panel);
   return {group,screenMat};
  };
  const a=makeCard(4.9,2.84,source),b=makeCard(5.2,3.1,edit),c=makeCard(1.65,2.9,portrait),d=makeCard(1.73,1.73,mono,true);
  const clip=document.createElement("video");clip.src="/video/creative-demo/vertical.mp4";clip.muted=true;clip.playsInline=true;clip.loop=true;clip.preload="none";
  const movie=new THREE.VideoTexture(clip);movie.colorSpace=THREE.SRGBColorSpace;textures.push(movie);
  const stop=()=>{clip.pause();live=false;c.screenMat.map=portrait;c.screenMat.needsUpdate=true;setPlaying(false);queue()};
  playAction.current=()=>{if(live){stop();return;}target=2;intro=false;setChapter(2);setStatus("");void clip.play().then(()=>{if(dead||!visible||document.hidden){clip.pause();return;}live=true;c.screenMat.map=movie;c.screenMat.needsUpdate=true;setPlaying(true);queue()}).catch(()=>{if(!dead)setStatus("Sample playback unavailable. Try the interactive studio.")})};
  // Five sculpted metallic ribbons: waveform becomes an ordered timeline, then splits into paths.
  const ribbons:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[];
  const N=144;
  for(let k=0;k<5;k++){
   const g=new THREE.BufferGeometry(),pos=new Float32Array((N+1)*2*3),idx:number[]=[];
   for(let j=0;j<N;j++){const i=j*2;idx.push(i,i+1,i+2,i+1,i+3,i+2);}
   g.setAttribute("position",new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));g.setIndex(idx);
   const mat=new THREE.MeshStandardMaterial({color:["#a66a28","#bd8744","#d4a36b","#e2bc89","#8d633d"][k],side:THREE.DoubleSide,roughness:.36,metalness:.45});
   const mesh=new THREE.Mesh(g,mat);mesh.frustumCulled=false;root.add(mesh);ribbons.push(mesh);
  }
  const point=new THREE.Vector3();
  function ribbonsAt(p:number,t:number){
   const flatten=smooth(p), split=smooth(p-1);
   for(let k=0;k<5;k++){
    const geo=ribbons[k].geometry,arr=geo.attributes.position.array as Float32Array;
    for(let j=0;j<=N;j++){
     const u=j/N,x=-4.9+9.8*u;
     const envelope=Math.sin(Math.PI*u),wave=(Math.sin(u*18+t*1.3)*.38+Math.sin(u*33-t*.7)*.12)*envelope;
     const pulse=gesture*Math.sin(u*12-clock*3+k*.35)*envelope*.13;
     const y=pulse-.15+(1-flatten)*(wave+(k-2)*.22)+flatten*(-1.62+Math.sin(u*Math.PI*1.5)*.25+(k-2)*.10)+split*(Math.sin(u*Math.PI)*.24+Math.pow(u,2)*(k-2)*.32);
     const z=-.95+(1-flatten)*Math.cos(u*8+k*.38)*.5+split*u*.65+flatten*Math.sin(u*Math.PI*2+k*.24)*.34;
     const width=.078+(1-flatten)*.075;
     point.set(x,y,z);
     for(let side=0;side<2;side++){const i=(j*2+side)*3;arr[i]=point.x;const twist=u*3.6+k*.22;arr[i+1]=point.y+(side?1:-1)*width*Math.cos(twist);arr[i+2]=point.z+(side?1:-1)*width*Math.sin(twist);}
    }
    geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();
   }
  }
  const pose=(g:THREE.Group,x:number,y:number,z:number,ry:number,rz:number,scale:number)=>{g.position.set(x,y,z);g.rotation.set(0,ry,rz);g.scale.setScalar(Math.max(.001,scale));g.visible=scale>.02};
  const mix=THREE.MathUtils.lerp;
  function compose(p:number,t:number){
   const f=smooth(p),o=smooth(p-1),opening=smooth(t/.85);
   pose(a.group,mix(-.3,-3.1,f)-o*.35,mix(.25,.63,f)+o*.45,mix(.6,-.55,f),mix(-.10,.20,f),mix(-.035,.09,f),mix(.99,.48,f)*(1-o*.18)*opening);
   pose(b.group,mix(.2,-.6,o),.22+o*.12,.25,mix(-.08,-.13,o),-.025, f*mix(1,.85,o));
   pose(c.group,mix(4.0,2.82,o),.12,.9,-.14,-.06,o);
   pose(d.group,mix(4.5,4.02,o),1.05,-.7,-.22,.10,o*.85);
   ribbonsAt(p,t);
   root.rotation.y=draw*px*.055;root.rotation.x=draw*py*.032;
   camera.position.set(mix(0,.15,f),.14, mix(10.8,11.9,f));camera.lookAt(0,0,0);
  }
  function frame(now:number){
   raf=0;if(dead||!visible||document.hidden)return;
   const dt=Math.min(.05,Math.max(.016,(now-last)/1000));last=now;elapsed+=dt;clock+=dt;gesture=reduce.matches?0:Math.max(0,gesture-dt*.52);
   if(reduce.matches){intro=false;phase=target;elapsed=Math.max(elapsed,1);}
   if(intro){phase=elapsed<1.0?0:elapsed<2.5?smooth((elapsed-1)/1.5):1+smooth((elapsed-2.5)/1.4);if(elapsed>=3.9){intro=false;phase=2;target=2;setChapter(2);}}
   else phase=reduce.matches?target:mix(phase,target,1-Math.exp(-dt*7));
   draw=reduce.matches?0:1;
   compose(phase,intro?elapsed:Math.max(1,Math.min(elapsed,3.9)));
   renderer.render(scene,camera);
   el.dataset.motion=intro?"intro":Math.abs(phase-target)>.003?"transition":live?"playback":"settled";
   el.dataset.chapter=String(Math.round(phase));
   if(intro){const active=Math.round(phase);if(active!==lastChapter){lastChapter=active;setChapter(active)}} if(intro||Math.abs(phase-target)>.003||live||gesture>.001)queue();
  }
  action.current=(n)=>{if(n===-1){if(live)stop();intro=!reduce.matches;elapsed=0;phase=reduce.matches?2:0;target=2;setChapter(2)}else{intro=false;target=n;setChapter(n);if(n!==2&&live)stop();}queue()};
  const resize=()=>{if(!el.clientWidth||!el.clientHeight)return;renderer.setSize(el.clientWidth,el.clientHeight,false);camera.aspect=el.clientWidth/el.clientHeight;camera.fov=camera.aspect<1.45?43:camera.aspect>2?29:34;camera.updateProjectionMatrix();queue()};
  const pointer=(e:PointerEvent)=>{if(reduce.matches||e.pointerType==="touch")return;const r=el.getBoundingClientRect();px=(e.clientX-r.left)/r.width*2-1;py=1-(e.clientY-r.top)/r.height*2;gesture=1;queue()};
  const leave=()=>{px=0;py=0;queue()};
  const hide=()=>{cancelAnimationFrame(raf);raf=0;if(live)stop()};
  const visibility=()=>{if(document.hidden)hide();else queue()};
  const lost=(e:Event)=>{e.preventDefault();failure.current()};
  const ro=new ResizeObserver(resize);ro.observe(el);
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){last=performance.now();queue()}else hide()},{threshold:.05});io.observe(el);
  el.addEventListener("pointermove",pointer);el.addEventListener("pointerleave",leave);document.addEventListener("visibilitychange",visibility);reduce.addEventListener("change",queue);renderer.domElement.addEventListener("webglcontextlost",lost);resize();
  return()=>{dead=true;action.current=()=>{};playAction.current=()=>{};cancelAnimationFrame(raf);ro.disconnect();io.disconnect();el.removeEventListener("pointermove",pointer);el.removeEventListener("pointerleave",leave);document.removeEventListener("visibilitychange",visibility);reduce.removeEventListener("change",queue);renderer.domElement.removeEventListener("webglcontextlost",lost);clip.pause();clip.removeAttribute("src");clip.load();const mats=new Set<THREE.Material>(),geos=new Set<THREE.BufferGeometry>();scene.traverse(o=>{if(o instanceof THREE.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();renderer.domElement.remove()};
 },[]);
 return <div className="living-voice">
  <div className="living-voice-heading"><span><Waveform size={18}/> From voice to vision</span><span>INTERACTIVE SAMPLE</span></div>
  <div className="living-voice-stage"><div className="living-voice-orbit" aria-hidden="true"/><div ref={host} className="living-voice-canvas" role="img" aria-label="Animated golden waveform ribbons connecting a source recording, the IZWI sample editor and portrait and square outputs"/><span className="living-voice-credit">Jozi Stories / fictional sample</span></div>
  <div className="living-voice-controls"><div className="living-voice-chapters" role="group" aria-label="Creative transformation">{chapters.map((c,i)=><button key={c.name} type="button" aria-pressed={chapter===i} onClick={()=>action.current(i)}><c.icon size={17}/>{c.name}</button>)}</div><div className="living-voice-play"><button type="button" onClick={()=>playAction.current()} aria-pressed={playing}>{playing?<Pause weight="fill" size={15}/>:<Play weight="fill" size={15}/>} {playing?"Pause clip":"Play clip"}</button><button type="button" aria-label="Replay introduction" onClick={()=>action.current(-1)}><ArrowCounterClockwise size={18}/></button></div></div>
  <div className="living-voice-caption" aria-live="polite"><FilmStrip size={16}/>{chapters[chapter].description}{status&&<span role="alert">{status}</span>}</div>
 </div>;
}
