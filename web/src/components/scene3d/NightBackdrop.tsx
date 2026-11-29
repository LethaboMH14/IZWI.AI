"use client";

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { easing } from 'maath';
import { useEffect, useRef } from 'react';
import { SceneRuntime, type SceneCallbacks } from './SceneRuntime';
import type { Viewport } from '@xyflow/react';

function World() {
  const { camera, gl } = useThree();
  const pose = useRef({ pointerX: 0, pointerY: 0, x: 0, y: 0, zoom: 1 });

  useEffect(() => {
    const stage = gl.domElement.closest('.sp-stage');
    if (!stage) return;
    const move = (event: Event) => {
      const { clientX, clientY } = event as PointerEvent;
      const { left, top, width, height } = stage.getBoundingClientRect();
      if (!width || !height) return;
      pose.current.pointerX = (clientX - left) / width * 2 - 1;
      pose.current.pointerY = (clientY - top) / height * 2 - 1;
    };
    const leave = () => { pose.current.pointerX = 0; pose.current.pointerY = 0; };
    const pan = (event: Event) => {
      const { x, y, zoom } = (event as CustomEvent<Viewport>).detail;
      Object.assign(pose.current, { x, y, zoom });
    };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerleave', leave);
    stage.addEventListener('izwi:viewport', pan);
    camera.lookAt(0, 1, -4);
    return () => {
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerleave', leave);
      stage.removeEventListener('izwi:viewport', pan);
    };
  }, [camera, gl]);

  useFrame((_, delta) => {
    if (document.hidden) return;
    const { pointerX, pointerY, x, y, zoom } = pose.current;
    easing.damp3(camera.position, [
      pointerX * .22 + Math.tanh(-x / 640) * .44,
      2.8 + pointerY * .12 + Math.tanh(-y / 480) * .19,
      6 - Math.tanh((zoom - 1) * 2) * .36,
    ], .3, Math.min(delta, .05));
    camera.lookAt(0, 1, -4);
  });

  return (
    <>
      <fog attach="fog" args={['#251a12', 9, 32]} />
      <ambientLight color="#ecdbc8" intensity={.42} />
      <pointLight color="#ffad52" intensity={65} position={[-3.5, 3.2, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.025, -9]}>
        <planeGeometry args={[48, 45]} />
        <meshStandardMaterial color="#30251b" metalness={.48} roughness={.31} />
      </mesh>
      <gridHelper args={[36, 36, '#96714a', '#59432e']} position={[0, 0, -8]} material-transparent material-opacity={.24} />
    </>
  );
}

export default function NightBackdrop(callbacks: SceneCallbacks) {
  return (
    <Canvas frameloop="demand" dpr={1} shadows={false} camera={{ position: [0, 2.8, 6], fov: 45 }}>
      <SceneRuntime {...callbacks} />
      <World />
    </Canvas>
  );
}
