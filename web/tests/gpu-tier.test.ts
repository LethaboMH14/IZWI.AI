import { describe, it, expect } from 'vitest';
import { downgradeScene, sceneTier, shouldUseStaticScene, type SceneConditions } from '../src/lib/gpu-tier';

const capable: SceneConditions = {
  webgl: true, reducedMotion: false, saveData: false, width: 1024,
  staticPreference: false, contextFailed: false,
};

describe('scene eligibility', () => {
  it('allows a capable desktop', () => expect(sceneTier(capable)).toBe('M'));
  it.each([{ webgl: false }, { reducedMotion: true }, { saveData: true }, { width: 767 }, { staticPreference: true }, { contextFailed: true }])(
    'falls back for %o', change => {
      const conditions = { ...capable, ...change };
      expect(shouldUseStaticScene(conditions)).toBe(true);
      expect(sceneTier(conditions)).toBe('S');
    },
  );
  it('allows the first desktop pixel', () => expect(sceneTier({ ...capable, width: 768 })).toBe('M'));
});

describe('runtime downgrade', () => {
  it('waits for three seconds of active frames', () => {
    expect(downgradeScene(Array(74).fill(40))).toBe('M');
    expect(downgradeScene(Array(75).fill(40))).toBe('S');
  });
  it('keeps M at the p95 boundary and tolerates an isolated stall', () => {
    expect(downgradeScene(Array(100).fill(33))).toBe('M');
    expect(downgradeScene([...Array(180).fill(17), 120])).toBe('M');
  });
  it('immediately falls back on context loss', () => expect(downgradeScene([], true)).toBe('S'));
});
