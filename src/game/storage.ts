import { BestRecord } from './types';

export const BEST_RECORD_KEY = 'germ_invasion_best_record';
const MUTE_PREF_KEY = 'germ_invasion_muted';

const DEFAULT_RECORD: BestRecord = {
  bestScore: 0,
  bestStage: 0,
  updatedAt: '',
};

export function loadBestRecord(): BestRecord {
  try {
    const raw = window.localStorage.getItem(BEST_RECORD_KEY);
    if (!raw) return { ...DEFAULT_RECORD };
    const parsed = JSON.parse(raw) as Partial<BestRecord>;
    const bestScore =
      typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
        ? Math.max(0, Math.floor(parsed.bestScore))
        : 0;
    const bestStage =
      typeof parsed.bestStage === 'number' && Number.isFinite(parsed.bestStage)
        ? Math.max(0, Math.min(5, Math.floor(parsed.bestStage)))
        : 0;
    return {
      bestScore,
      bestStage,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { ...DEFAULT_RECORD };
  }
}

export function saveBestRecord(
  score: number,
  reachedStage: number
): { record: BestRecord; isNewBestScore: boolean } {
  const prev = loadBestRecord();
  const safeScore = Math.max(0, Math.floor(score));
  const safeStage = Math.max(1, Math.min(5, Math.floor(reachedStage)));

  const isNewBestScore = safeScore > prev.bestScore;
  const next: BestRecord = {
    bestScore: Math.max(prev.bestScore, safeScore),
    bestStage: Math.max(prev.bestStage, safeStage),
    updatedAt:
      isNewBestScore || safeStage > prev.bestStage
        ? new Date().toISOString()
        : prev.updatedAt,
  };

  try {
    window.localStorage.setItem(BEST_RECORD_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }

  return { record: next, isNewBestScore };
}

export function loadMutedPreference(): boolean {
  try {
    return window.localStorage.getItem(MUTE_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_PREF_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}
