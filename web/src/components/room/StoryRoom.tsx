"use client";

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useProject } from '@/components/workspace/ProjectProvider';
import { stageCounts } from '@/lib/stage-counts';
import { media } from '@/lib/format';
import { SceneBoundary, useSceneGate } from '../scene3d/SceneGate';
import '@/app/scene3d.css';
import './story-room.css';
import { nextRoomStage, sourceSummary } from './summary';

const RoomScene = dynamic(() => import('./RoomScene'), { ssr: false });

export function StoryRoom() {
  const state = useProject(s => s.state);
  const [selected, setSelected] = useState<number | null>(null);
  const scene = useSceneGate();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const stages = stageCounts(state);
  const nextStage = nextRoomStage(stages);
  const source = sourceSummary(state.source?.filename ?? null, state.source?.durationMs ?? null);
  const samples = state.peaks.length <= 120 ? state.peaks : Array.from({ length: 120 }, (_, i) => state.peaks[Math.floor((i * state.peaks.length) / 120)]);
  // Rounded so server and browser print identical numbers during hydration.
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const ring = samples.map((v, i) => {
    const a = (i * Math.PI * 2) / samples.length;
    const n = Math.min(1, Math.abs(Number.isFinite(v) ? v : 0)) * 30;
    return { x1: r2(Math.sin(a) * 65), y1: r2(Math.cos(a) * 65), x2: r2(Math.sin(a) * (67 + n)), y2: r2(Math.cos(a) * (67 + n)) };
  });
  const base = `/app/p/${encodeURIComponent(state.project.id)}`;
  return (
    <section className="izwi-room" data-scene-root aria-label={`${state.project.title} story room`}>
      <header>
        <p>Story Room</p>
        <h1>{state.project.title}</h1>
      </header>
      <div className="izwi-room-art">
        {!scene.live && <svg className="izwi-ring" viewBox="-110 -110 220 220" aria-hidden="true">
          <circle r="65" fill="none" stroke="#684523" strokeWidth="1" />
          {ring.map((line, i) => <line key={i} {...line} stroke="#e6aa53" strokeWidth="2" />)}
        </svg>}
        {scene.eligible && (
          <SceneBoundary onFailure={scene.onFailure}>
            <div className="izwi-room-canvas">
              <RoomScene {...scene} peaks={state.peaks} stages={stages} selected={selected} onSelect={setSelected} />
            </div>
          </SceneBoundary>
        )}
        {state.poster && <div className="izwi-room-source-preview"><img src={media(state.poster.id)} alt="Project source preview"/><span>Original recording</span></div>}
        <aside className="izwi-room-summary" aria-hidden="false" aria-label="Project summary">
          <div className="izwi-room-summary-top">
            <span className="izwi-room-summary-kicker">PROJECT AT A GLANCE</span>
            <span className="izwi-room-summary-state" data-tone={nextStage.tone}>{nextStage.tone === 'done' ? 'Ready' : nextStage.tone === 'held' ? 'Needs attention' : nextStage.tone === 'working' ? 'In progress' : 'Getting started'}</span>
          </div>
          <p className="izwi-room-media-name" title={source.filename ?? undefined}>{source.filename ?? 'No recording added'}</p>
          <p className="izwi-room-media-meta">{source.filename ? `Source recording${source.duration ? ` / ${source.duration}` : ''}` : 'Add a source recording to begin this story.'}</p>
          {!state.peaks.length && <p className="izwi-room-wave-hint">{source.filename ? 'Waveform will appear when audio analysis is ready.' : 'Your voice ring will take shape around your recording.'}</p>}
          <Link className="izwi-room-next" href={`${base}${nextStage.id === 'create' ? '' : `/${nextStage.id}`}`} aria-label={`Open ${nextStage.label}: ${nextStage.detail}`}>
            <span><small>{nextStage.tone === 'done' ? 'PROJECT STATUS' : `NEXT STEP / ${nextStage.label}`}</small><strong>{nextStage.detail}</strong></span>
            <span className="izwi-room-next-arrow" aria-hidden="true">&rarr;</span>
          </Link>
        </aside>
      </div>
      <ol className="izwi-stations">
        {stages.map((stage, i) => (
          <li key={stage.id} data-tone={stage.tone} data-active={selected === i}>
            <button type="button" onClick={() => setSelected(i)} aria-expanded={selected === i}>
              <strong>{stage.label}</strong>
              {stage.count && <span>{stage.count}</span>}
              <small>{stage.detail}</small>
            </button>
            {selected === i && <Link href={`${base}${i === 0 ? '' : `/${stage.id}`}`}>Open {stage.label} <span aria-hidden="true">→</span></Link>}
          </li>
        ))}
      </ol>
    </section>
  );
}
export default StoryRoom;
