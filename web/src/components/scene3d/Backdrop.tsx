"use client";
import dynamic from 'next/dynamic';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { browserSceneConditions, shouldUseStaticScene } from '@/lib/gpu-tier';
import '@/app/scene3d.css';
const NightBackdrop = dynamic(() => import('./NightBackdrop'), { ssr:false });
class SceneBoundary extends Component<{children:ReactNode; onFailure:()=>void},{failed:boolean}> {
 state = {failed:false}; static getDerivedStateFromError() { return {failed:true}; }
 componentDidCatch() { this.props.onFailure(); }
 render() { return this.state.failed ? null : this.props.children; }
}
// Animated skyline layer over the Jozi photo: twinkling windows, light trails, haze, a moving grid floor.
// Pure CSS and SVG, so it also runs where WebGL is off; it stops under reduced motion, save-data and the static-scene switch.
const WINDOWS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 37.3) % 100, y: 12 + ((i * 53.7) % 26), d: (i * 0.71) % 6, w: i % 3 === 0 ? 3 : 2 }));
function SkylineFx() {
 return <div className="izwi-skyline-fx">
  <svg className="izwi-sky-windows" viewBox="0 0 100 50" preserveAspectRatio="none">{WINDOWS.map((w, i) => <rect key={i} x={w.x} y={w.y} width={w.w * 0.18} height={w.w * 0.22} style={{ animationDelay: `${w.d}s` }} />)}</svg>
  <svg className="izwi-sky-trails" viewBox="0 0 1000 200" preserveAspectRatio="none">
   <path className="t-amber" d="M-20 150 C 220 120, 420 128, 620 112 S 900 96, 1030 92" />
   <path className="t-red" d="M1030 162 C 780 150, 560 160, 360 146 S 90 136, -20 140" />
   <path className="t-amber t-slow" d="M-20 176 C 300 170, 640 178, 1030 168" />
  </svg>
  <div className="izwi-sky-haze" />
 </div>;
}
function animatedSkyline(): boolean {
 const c = browserSceneConditions(false);
 return !c.reducedMotion && !c.saveData && !c.staticPreference && !document.querySelector('.z-shell[data-izwi-motion="reduced"]');
}
export function Backdrop() {
 const [ready,setReady] = useState(false), [failed,setFailed] = useState(false), [fx,setFx] = useState(false);
 useEffect(() => {
  let idle = 0; const update = () => { setFx(animatedSkyline()); if (shouldUseStaticScene(browserSceneConditions(failed))) { setReady(false); return; } if ('requestIdleCallback' in window) idle = window.requestIdleCallback(() => setReady(true)); else idle = globalThis.setTimeout(() => setReady(true), 1) as unknown as number; };
  const motion = matchMedia('(prefers-reduced-motion: reduce)'); update(); window.addEventListener('resize',update); window.addEventListener('storage',update); window.addEventListener('izwi:staticscene',update); motion.addEventListener('change',update);
  return () => { window.removeEventListener('resize',update); window.removeEventListener('storage',update); window.removeEventListener('izwi:staticscene',update); motion.removeEventListener('change',update); if ('cancelIdleCallback' in window) window.cancelIdleCallback(idle); else clearTimeout(idle); };
 },[failed]);
 return <div className="izwi-backdrop" aria-hidden="true"><div className="izwi-static-backdrop" data-moving={fx ? "" : undefined}/>{ready && !failed && <SceneBoundary onFailure={() => setFailed(true)}><div className="izwi-backdrop-canvas"><NightBackdrop onFailure={() => setFailed(true)}/></div></SceneBoundary>}{fx && <SkylineFx/>}</div>;
}
