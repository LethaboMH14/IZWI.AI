import { percentile } from './perf-probe';

export type SceneTier = 'S' | 'M';
export type SceneConditions = {
  webgl: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  width: number;
  staticPreference: boolean;
  contextFailed: boolean;
};

export function shouldUseStaticScene(c: SceneConditions): boolean {
  return !c.webgl || c.reducedMotion || c.saveData || c.width <= 767 || c.staticPreference || c.contextFailed;
}

export function sceneTier(conditions: SceneConditions): SceneTier {
  return shouldUseStaticScene(conditions) ? 'S' : 'M';
}

export const ACTIVE_WINDOW_MS = 3000;
export const SCENE_IDLE_MS = 4000;
export const SCENE_DRIVE = 'izwi:scene-drive';

/** Input is a rolling window of consecutive rendered frames, with demand-loop gaps removed. */
export function downgradeScene(samples: readonly number[], contextLost = false): SceneTier {
  if (contextLost) return 'S';
  const active = samples.filter(ms => Number.isFinite(ms) && ms > 0);
  if (active.reduce((sum, ms) => sum + ms, 0) < ACTIVE_WINDOW_MS) return 'M';
  return (percentile(active, .95) ?? 0) > 33 ? 'S' : 'M';
}

export function staticScenePreference(): boolean {
  try { return localStorage.getItem('izwi:staticScene') === '1'; } catch { return false; }
}

export function browserSceneConditions(contextFailed = false, knownWebgl?: boolean): SceneConditions {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const conditions = {
    webgl: knownWebgl ?? true, staticPreference: staticScenePreference(), contextFailed,
    width: window.innerWidth, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: Boolean(connection?.saveData),
  };
  if (knownWebgl !== undefined || shouldUseStaticScene(conditions)) return conditions;

  try {
    // Three's renderer requires WebGL 2. Release the capability test context immediately.
    const gl = document.createElement('canvas').getContext('webgl2');
    conditions.webgl = Boolean(gl && !gl.isContextLost());
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { conditions.webgl = false; }
  return conditions;
}
