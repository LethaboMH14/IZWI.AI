"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { browserSceneConditions, sceneTier } from '@/lib/gpu-tier';
import { noWebGL, perfEnabled, reportPerf, type PerfSummary } from '@/lib/perf-probe';

export class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function useSceneGate() {
  const [eligible, setEligible] = useState(false);
  const [live, setLive] = useState(false);
  const failure = useRef(false);
  const reported = useRef(false);
  const onReport = useCallback((summary: PerfSummary) => {
    if (reported.current || !perfEnabled()) return;
    reported.current = true;
    reportPerf(summary);
  }, []);
  const onFailure = useCallback(() => {
    failure.current = true;
    setLive(false);
    setEligible(false);
    onReport(noWebGL);
  }, [onReport]);

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget }).connection;
    let knownWebgl: boolean | undefined;
    const update = () => {
      const conditions = browserSceneConditions(failure.current, knownWebgl);
      if (!conditions.reducedMotion && !conditions.saveData && !conditions.staticPreference && conditions.width > 767 && !conditions.contextFailed) {
        knownWebgl = conditions.webgl;
      }
      const capable = sceneTier(conditions) === 'M';
      setEligible(capable);
      if (!capable) {
        setLive(false);
        onReport(noWebGL);
      }
    };
    const initial = window.setTimeout(update, 0);
    window.addEventListener('resize', update);
    window.addEventListener('storage', update);
    window.addEventListener('izwi:staticscene', update);
    motion.addEventListener('change', update);
    connection?.addEventListener('change', update);
    return () => {
      clearTimeout(initial);
      window.removeEventListener('resize', update);
      window.removeEventListener('storage', update);
      window.removeEventListener('izwi:staticscene', update);
      motion.removeEventListener('change', update);
      connection?.removeEventListener('change', update);
    };
  }, [onReport]);

  const onLive = useCallback(() => setLive(true), []);
  return { eligible, live, onLive, onFailure, onReport };
}
