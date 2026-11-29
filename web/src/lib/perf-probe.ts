import type { SceneTier } from './gpu-tier';

export function percentile(values: readonly number[], p: number): number | null {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1))];
}

export function frameStats(values: readonly number[]) {
  return { medianMs: percentile(values, .5), p95Ms: percentile(values, .95) };
}

export type PerfSummary = ReturnType<typeof frameStats> & {
  heapDeltaMB: number | null;
  contextLosses: number;
  tier: SceneTier;
  frames: number;
  status: 'ok' | 'no-webgl' | 'context-lost' | 'downgraded' | 'insufficient-activity';
};

declare global { interface Window { __izwiPerf?: PerfSummary } }

export function perfEnabled() {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('perf') === '1';
}

export function reportPerf(summary: PerfSummary) {
  if (!perfEnabled()) return;
  window.__izwiPerf = summary;
  console.info('[izwi:perf]', summary);
}

export const noWebGL: PerfSummary = {
  ...frameStats([]), heapDeltaMB: null, contextLosses: 0, tier: 'S', frames: 0, status: 'no-webgl',
};

function heapBytes() {
  return (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
}

/** Start at the first driven frame, then sample consecutive rendered frames for 20 seconds. */
export function createPerfProbe(context: Pick<WebGLRenderingContext, 'isContextLost'>, report: (result: PerfSummary) => void) {
  const frames: number[] = [];
  let startHeap: number | undefined;
  let timer: number | undefined;
  let activeMs = 0;
  let finished = false;

  function finish(tier: SceneTier, status: PerfSummary['status'], contextLosses = 0) {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    const endHeap = heapBytes();
    report({
      ...frameStats(frames), tier, status, contextLosses, frames: frames.length,
      heapDeltaMB: startHeap === undefined || endHeap === undefined ? null : (endHeap - startHeap) / 1048576,
    });
  }

  return {
    frame(delta: number) {
      if (finished) return;
      if (timer === undefined) {
        if (context.isContextLost()) { finish('S', 'no-webgl'); return; }
        startHeap = heapBytes();
        timer = window.setTimeout(() => {
          if (context.isContextLost()) finish('S', 'context-lost', 1);
          else finish('M', activeMs >= 18000 ? 'ok' : 'insufficient-activity');
        }, 20000);
      }
      if (delta > 0) {
        frames.push(delta);
        activeMs += delta;
      }
    },
    loseContext: () => finish('S', 'context-lost', 1),
    downgrade: () => finish('S', 'downgraded'),
    dispose: () => { finished = true; window.clearTimeout(timer); },
  };
}
