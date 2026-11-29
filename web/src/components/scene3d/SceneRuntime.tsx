"use client";

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { ACTIVE_WINDOW_MS, SCENE_DRIVE, SCENE_IDLE_MS, downgradeScene } from '@/lib/gpu-tier';
import { createPerfProbe, perfEnabled, type PerfSummary } from '@/lib/perf-probe';

export type SceneCallbacks = {
  onFailure: () => void;
  onLive: () => void;
  onReport: (summary: PerfSummary) => void;
};

export function SceneRuntime({ onFailure, onLive, onReport }: SceneCallbacks) {
  const { gl, invalidate } = useThree();
  const runtime = useRef<{ driveUntil: number; last: number; duration: number; window: number[]; checkAt: number; probe?: ReturnType<typeof createPerfProbe> } | null>(null);

  useEffect(() => {
    const canvas = gl.domElement;
    const context = gl.getContext();
    const root = canvas.closest('[data-scene-root]');
    if (!canvas.isConnected || context.isContextLost() || !root) { onFailure(); return; }

    const probe = perfEnabled() ? createPerfProbe(context, onReport) : undefined;
    const state = { driveUntil: 0, last: 0, duration: 0, window: [] as number[], checkAt: 0, probe };
    runtime.current = state;
    const drive = () => {
      if (document.hidden) return;
      const now = performance.now();
      if (now >= state.driveUntil) state.last = 0;
      state.driveUntil = now + SCENE_IDLE_MS;
      invalidate();
    };
    const visibility = () => {
      state.last = 0;
      state.driveUntil = 0;
      state.window.length = 0;
      state.duration = 0;
    };
    const loss = (event: Event) => {
      event.preventDefault();
      probe?.loseContext();
      onFailure();
    };

    const inputs = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'click', SCENE_DRIVE];
    for (const event of inputs) root.addEventListener(event, drive, { capture: true, passive: true });
    document.addEventListener('visibilitychange', visibility);
    canvas.addEventListener('webglcontextlost', loss);
    onLive();

    return () => {
      runtime.current = null;
      probe?.dispose();
      for (const event of inputs) root.removeEventListener(event, drive, true);
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', loss);
    };
  }, [gl, invalidate, onFailure, onLive, onReport]);

  useFrame(() => {
    const state = runtime.current;
    const now = performance.now();
    if (!state || document.hidden || now >= state.driveUntil) return;

    if (!state.last) {
      state.window.length = 0;
      state.duration = 0;
    }
    const delta = state.last ? now - state.last : 0;
    state.last = now;
    state.probe?.frame(delta);
    if (delta > 0) {
      state.window.push(delta);
      state.duration += delta;
      while (state.duration - state.window[0] >= ACTIVE_WINDOW_MS) {
        state.duration -= state.window.shift()!;
      }
      if (state.duration >= ACTIVE_WINDOW_MS && now >= state.checkAt) {
        state.checkAt = now + 250;
        if (downgradeScene(state.window) === 'S') {
          state.probe?.downgrade();
          onFailure();
          return;
        }
      }
    }
    invalidate();
  });

  return null;
}
