"use client";

import { Html } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { easing } from 'maath';
import { useEffect, useMemo, useRef } from 'react';
import { CatmullRomCurve3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { StageCount } from '@/lib/stage-counts';
import { SCENE_DRIVE } from '@/lib/gpu-tier';
import { SceneRuntime, type SceneCallbacks } from '../scene3d/SceneRuntime';

type RoomProps = {
  peaks: number[];
  stages: StageCount[];
  selected: number | null;
  onSelect: (index: number) => void;
};

const OVERVIEW = [0, 8, 12] as const;
const STATION_RADIUS = 4.3;

function VoiceStrand({ peaks }: { peaks: number[] }) {
  const strand = useRef<Mesh>(null);
  const ink = useRef<MeshStandardMaterial>(null);
  const phase = useRef(0);
  const path = useMemo(() => {
    if (!peaks.length) return null;
    const count = Math.max(8, Math.min(120, peaks.length));
    return new CatmullRomCurve3(Array.from({ length: count }, (_, i) => {
      const raw = peaks[Math.floor(i * peaks.length / count)];
      const amplitude = Number.isFinite(raw) ? Math.min(1, Math.abs(raw)) : 0;
      const angle = i / count * Math.PI * 2;
      const radius = 2.02 + amplitude * .48;
      return new Vector3(Math.sin(angle) * radius, .25 + amplitude * .65, Math.cos(angle) * radius);
    }), true, 'centripetal');
  }, [peaks]);

  useFrame((_, delta) => {
    if (document.hidden || !strand.current || !ink.current) return;
    // Advance only while frames render, including when the demand loop wakes.
    phase.current += Math.min(delta, .05);
    const breath = Math.sin(phase.current * .95);
    strand.current.scale.setScalar(1 + .022 * breath);
    ink.current.emissiveIntensity = 1.05 + .18 * breath;
  });

  if (!path) return null;
  return (
    <mesh ref={strand}>
      <tubeGeometry args={[path, 240, .036, 8, true]} />
      <meshStandardMaterial ref={ink} color="#ffd294" emissive="#eb861d" emissiveIntensity={1.05} metalness={.2} roughness={.25} />
    </mesh>
  );
}

function Interior({ peaks, stages, selected, onSelect }: RoomProps) {
  const { camera, gl, pointer } = useThree();
  const lookAt = useRef(new Vector3());
  const orbit = useRef({ angle: 0, radius: 12, height: 8 });
  const previousSelection = useRef(selected);
  const focus = useRef(new Vector3());
  const stationCount = stages.length;
  const angleOf = (index: number) => (index + .5) / stationCount * Math.PI * 2;

  useEffect(() => { camera.lookAt(lookAt.current); }, [camera]);
  useEffect(() => {
    if (previousSelection.current === selected) return;
    previousSelection.current = selected;
    gl.domElement.dispatchEvent(new Event(SCENE_DRIVE, { bubbles: true }));
  }, [gl, selected]);

  useFrame((_, frameDelta) => {
    if (document.hidden) return;
    const delta = Math.min(frameDelta, .05);
    if (selected === null) {
      easing.dampAngle(orbit.current, 'angle', pointer.x * .18, .38, delta);
      easing.damp(orbit.current, 'radius', 12, .38, delta);
      easing.damp(orbit.current, 'height', 8 + pointer.y * .42, .38, delta);
      focus.current.set(0, .15, 0);
    } else {
      const angle = (selected + .5) / stationCount * Math.PI * 2;
      easing.dampAngle(orbit.current, 'angle', angle, .38, delta);
      easing.damp(orbit.current, 'radius', 8.7, .38, delta);
      easing.damp(orbit.current, 'height', 5.3, .38, delta);
      focus.current.set(Math.sin(angle) * 2.45, .35, Math.cos(angle) * 2.45);
    }
    const { angle, radius, height } = orbit.current;
    camera.position.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
    easing.damp3(lookAt.current, focus.current, .38, delta);
    camera.lookAt(lookAt.current);
  });

  return (
    <>
      <color attach="background" args={['#15100c']} />
      <fog attach="fog" args={['#251910', 13, 32]} />
      <ambientLight color="#ffd9b0" intensity={.47} />
      <pointLight position={[-2, 6, 1.5]} color="#ffb85e" intensity={100} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[46, 46]} />
        <meshStandardMaterial color="#2c231b" metalness={.42} roughness={.36} />
      </mesh>
      <gridHelper args={[30, 30, '#8a643d', '#584331']} position={[0, .01, 0]} material-transparent material-opacity={.21} />
      <VoiceStrand peaks={peaks} />
      {stages.map((stage, index) => {
        const angle = angleOf(index);
        const active = selected === index;
        const edge = stage.tone === 'held' ? '#b86c56' : '#d18c3e';
        return (
          <group key={stage.id} position={[Math.sin(angle) * STATION_RADIUS, 0, Math.cos(angle) * STATION_RADIUS]} rotation={[0, angle, 0]}>
            <mesh position={[0, .105, 0]} onClick={event => { event.stopPropagation(); onSelect(index); }}>
              <boxGeometry args={[1.72, .21, 1.03]} />
              <meshStandardMaterial color="#191612" emissive={edge} emissiveIntensity={active ? .38 : .15} metalness={.52} roughness={.3} />
            </mesh>
            <mesh position={[0, .23, 0]} onClick={event => { event.stopPropagation(); onSelect(index); }}>
              <boxGeometry args={[1.78, .045, 1.09]} />
              <meshPhysicalMaterial color={edge} metalness={.23} roughness={.22} clearcoat={1} clearcoatRoughness={.17}
                transparent opacity={.69} emissive={edge} emissiveIntensity={active ? .28 : .06} />
            </mesh>
            <Html center position={[0, .34, 0]} zIndexRange={[5, 1]} style={{ pointerEvents: 'none' }}>
              <span className="izwi-plate-label" aria-hidden="true" data-active={active}>
                {stage.label}{stage.count && <b>{stage.count}</b>}
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
}

export default function RoomScene({ onFailure, onLive, onReport, ...room }: SceneCallbacks & RoomProps) {
  return (
    <Canvas frameloop="demand" dpr={1} shadows={false} camera={{ position: [...OVERVIEW], fov: 43 }}>
      <SceneRuntime {...{ onFailure, onLive, onReport }} />
      <Interior {...room} />
    </Canvas>
  );
}
