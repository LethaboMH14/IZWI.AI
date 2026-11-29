"use client";

import dynamic from 'next/dynamic';
import { SceneBoundary, useSceneGate } from './SceneGate';
import '@/app/scene3d.css';

const NightBackdrop = dynamic(() => import('./NightBackdrop'), { ssr: false });

export function Backdrop() {
  const scene = useSceneGate();
  return (
    <div className="izwi-backdrop" data-scene-live={scene.live} aria-hidden="true">
      <div className="izwi-static-backdrop" />
      {scene.eligible && (
        <SceneBoundary onFailure={scene.onFailure}>
          <div className="izwi-backdrop-canvas"><NightBackdrop {...scene} /></div>
        </SceneBoundary>
      )}
    </div>
  );
}
