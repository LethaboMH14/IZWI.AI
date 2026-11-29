import { describe, expect, it } from 'vitest';
import type { StageCount } from '@/lib/stage-counts';
import { formatDuration, nextRoomStage, sourceSummary } from './summary';

const stages: StageCount[] = [
  { id: 'create', label: 'Create', count: null, tone: 'done', detail: 'Transcript ready' },
  { id: 'localise', label: 'Localise', count: null, tone: 'idle', detail: 'No translations yet' },
  { id: 'protect', label: 'Protect', count: null, tone: 'held', detail: 'Waiting on consent' },
  { id: 'publish', label: 'Publish', count: null, tone: 'idle', detail: 'Nothing rendered yet' },
  { id: 'earn', label: 'Earn', count: null, tone: 'idle', detail: 'No licence offer yet' },
];

describe('Story Room summary data', () => {
  it('formats media duration without rounding up partial seconds', () => {
    expect(formatDuration(3_659_999)).toBe('1:00:59');
    expect(formatDuration(84_000)).toBe('1:24');
    expect(formatDuration(-1)).toBe('0:00');
  });

  it('keeps the actual filename and optional duration from project state', () => {
    expect(sourceSummary('episode-04.wav', 91_000)).toEqual({ filename: 'episode-04.wav', duration: '1:31' });
    expect(sourceSummary(null, null)).toEqual({ filename: null, duration: null });
  });

  it('routes the next action to the earliest unfinished or held stage', () => {
    expect(nextRoomStage(stages).id).toBe('localise');
    expect(nextRoomStage(stages.map(stage => stage.id === 'localise' ? { ...stage, tone: 'done' } : stage)).id).toBe('protect');
  });

  it('reports the last stage when all stages are complete', () => {
    expect(nextRoomStage(stages.map(stage => ({ ...stage, tone: 'done' }))).id).toBe('earn');
  });
});
