import { describe, expect, it } from 'vitest';
import { frameStats, percentile } from '../src/lib/perf-probe';

describe('performance statistics', () => {
  it('calculates nearest rank without mutating samples', () => {
    const samples = [40, 10, 20, 30];
    expect(frameStats(samples)).toEqual({ medianMs: 20, p95Ms: 40 });
    expect(samples).toEqual([40, 10, 20, 30]);
  });
  it('returns null without finite samples', () => {
    expect(frameStats([])).toEqual({ medianMs: null, p95Ms: null });
    expect(percentile([NaN, Infinity], .95)).toBeNull();
  });
});
