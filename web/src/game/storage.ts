import type { PersistedData, SavedSession } from './types';

const STORAGE_KEY = 'snapblock_state_v1';

const DEFAULT_DATA: PersistedData = {
  bestScore: 0,
  maxComboAllTime: 0,
  totalLinesCleared: 0,
  highestStage: 1,
  soundEnabled: true,
  hapticsEnabled: true,
  classicSession: null,
};

export function loadPersistedData(): PersistedData {
  if (typeof window === 'undefined') return { ...DEFAULT_DATA };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA };
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      maxComboAllTime:
        typeof parsed.maxComboAllTime === 'number' ? parsed.maxComboAllTime : 0,
      totalLinesCleared:
        typeof parsed.totalLinesCleared === 'number'
          ? parsed.totalLinesCleared
          : 0,
      highestStage:
        typeof parsed.highestStage === 'number' && parsed.highestStage >= 1
          ? parsed.highestStage
          : 1,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : true,
      classicSession: isValidSession(parsed.classicSession)
        ? parsed.classicSession
        : null,
    };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

function isValidSession(session: unknown): session is SavedSession {
  if (!session || typeof session !== 'object') return false;
  const s = session as Partial<SavedSession>;
  return (
    s.mode === 'classic' &&
    Array.isArray(s.board) &&
    s.board.length === 8 &&
    Array.isArray(s.tray) &&
    s.tray.length === 3 &&
    typeof s.score === 'number'
  );
}

export function savePersistedData(data: PersistedData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota full or blocked
  }
}
