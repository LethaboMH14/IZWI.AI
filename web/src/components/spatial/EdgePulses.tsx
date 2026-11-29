"use client";

import { useEffect, useRef } from 'react';
import { SCENE_DRIVE, SCENE_IDLE_MS } from '@/lib/gpu-tier';
import type { GraphEdge } from '@/lib/spatial-layout';

const MAX_PULSES = 60;

export function EdgePulses({ edges, lit }: { edges: GraphEdge[]; lit: Set<string> }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const flow = el?.closest('.react-flow');
    const root = el?.closest('[data-scene-root]');
    const backdrop = root?.querySelector('.sp-backdrop');
    const ctx = el?.getContext('2d');
    if (!el || !flow || !root || !backdrop || !ctx || !lit.size) return;

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const active = edges.filter(edge => lit.has(edge.id));
    const cache = new Map<string, { path: SVGPathElement; d: string | null; length: number }>();
    let frame = 0;
    let driveUntil = 0;
    let beginning = 0;

    function draw(now: number) {
      frame = 0;
      ctx!.clearRect(0, 0, el!.width, el!.height);
      if (document.hidden || motion.matches || now >= driveUntil || !backdrop!.querySelector('[data-scene-live="true"]')) return;

      const rect = el!.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      if (el!.width !== width) el!.width = width;
      if (el!.height !== height) el!.height = height;

      let visible = 0;
      for (const [index, edge] of active.entries()) {
        const prior = cache.get(edge.id);
        const path = prior?.path.isConnected
          ? prior.path
          : flow!.querySelector<SVGPathElement>(`path.react-flow__edge-path#${CSS.escape(edge.id)}`);
        const d = path?.getAttribute('d');
        if (!path || !d) continue;

        const length = prior?.path === path && prior.d === d ? prior.length : path.getTotalLength();
        if (prior?.path !== path || prior.d !== d) cache.set(edge.id, { path, d, length });
        const matrix = path.getScreenCTM();
        if (!matrix || !length) continue;

        const held = edge.tone === 'held';
        const progress = (now - beginning) / 1400;
        const t = held ? Math.min(1, progress) : (progress + index * .13) % 1;
        const point = path.getPointAtLength(t * length).matrixTransform(matrix);
        const x = point.x - rect.left, y = point.y - rect.top;
        if (x < -8 || y < -8 || x > width + 8 || y > height + 8) continue;

        ctx!.beginPath();
        ctx!.fillStyle = held ? '#df947d' : '#ffd081';
        ctx!.shadowColor = ctx!.fillStyle;
        ctx!.shadowBlur = 8;
        ctx!.arc(x, y, held && t === 1 ? 3.4 : 2.5, 0, Math.PI * 2);
        ctx!.fill();
        if (++visible === MAX_PULSES) break;
      }
      frame = requestAnimationFrame(draw);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      driveUntil = 0;
      ctx!.clearRect(0, 0, el!.width, el!.height);
    }
    function drive() {
      if (document.hidden || motion.matches || !backdrop!.querySelector('[data-scene-live="true"]')) return;
      const now = performance.now();
      if (!frame) {
        beginning = now;
        frame = requestAnimationFrame(draw);
      }
      driveUntil = now + SCENE_IDLE_MS;
    }

    const observer = new MutationObserver(() => {
      if (backdrop.querySelector('[data-scene-live="true"]')) drive();
      else stop();
    });
    observer.observe(backdrop, { subtree: true, attributes: true, attributeFilter: ['data-scene-live'] });
    const inputs = ['pointermove', 'pointerdown', 'wheel', 'keydown', SCENE_DRIVE];
    for (const event of inputs) root.addEventListener(event, drive, { capture: true, passive: true });
    document.addEventListener('visibilitychange', stop);
    motion.addEventListener('change', stop);
    drive();

    return () => {
      stop();
      observer.disconnect();
      for (const event of inputs) root.removeEventListener(event, drive, true);
      document.removeEventListener('visibilitychange', stop);
      motion.removeEventListener('change', stop);
    };
  }, [edges, lit]);

  return <canvas ref={canvas} className="sp-pulses" aria-hidden="true" />;
}
