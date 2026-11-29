import type { StageCount } from '@/lib/stage-counts';

export function nextRoomStage(stages: StageCount[]): StageCount {
  return stages.find(stage => stage.tone !== 'done') ?? stages.at(-1)!;
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function sourceSummary(filename: string | null, durationMs: number | null) {
  return { filename, duration: durationMs === null ? null : formatDuration(durationMs) };
}
