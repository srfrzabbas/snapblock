import type { AchievementId, PersistedData, SavedSession, ThemeId } from './types';

const STORAGE_KEY = 'snapblock_state_v1';

const DEFAULT_DATA: PersistedData = {
  bestScore: 0,
  maxComboAllTime: 0,
  totalLinesCleared: 0,
  highestStage: 1,
  stageStars: {},
  dailyStreak: 0,
  lastDailyDate: null,
  dailyCompletedDates: [],
  achievements: [],
  xp: 0,
  missionsCompleted: 0,
  theme: 'midnight',
  soundEnabled: true,
  musicEnabled: true,
  hapticsEnabled: true,
  classicSession: null,
};

const VALID_THEMES: ThemeId[] = ['midnight', 'emerald', 'obsidian', 'daylight'];

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadPersistedData(): PersistedData {
  if (typeof window === 'undefined') return { ...DEFAULT_DATA };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA };
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const theme = VALID_THEMES.includes(parsed.theme as ThemeId)
      ? (parsed.theme as ThemeId)
      : 'midnight';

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
      stageStars:
        parsed.stageStars && typeof parsed.stageStars === 'object'
          ? parsed.stageStars
          : {},
      dailyStreak:
        typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      lastDailyDate:
        typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : null,
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
        ? parsed.dailyCompletedDates.filter((x): x is string => typeof x === 'string')
        : [],
      achievements: Array.isArray(parsed.achievements)
        ? (parsed.achievements as AchievementId[])
        : [],
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      missionsCompleted:
        typeof parsed.missionsCompleted === 'number' ? parsed.missionsCompleted : 0,
      theme,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : true,
      classicSession: isValidSession(parsed.classicSession)
        ? normalizeSession(parsed.classicSession)
        : null,
    };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

function isValidSession(session: unknown): session is Partial<SavedSession> & {
  board: SavedSession['board'];
  tray: SavedSession['tray'];
  score: number;
} {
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

function normalizeSession(
  s: Partial<SavedSession> & {
    board: SavedSession['board'];
    tray: SavedSession['tray'];
    score: number;
  },
): SavedSession {
  return {
    mode: 'classic',
    board: s.board,
    tray: s.tray,
    score: s.score,
    combo: typeof s.combo === 'number' ? s.combo : 0,
    comboGrace: typeof s.comboGrace === 'number' ? s.comboGrace : 0,
    linesCleared: typeof s.linesCleared === 'number' ? s.linesCleared : 0,
    maxCombo: typeof s.maxCombo === 'number' ? s.maxCombo : 0,
    bombCharges: typeof s.bombCharges === 'number' ? s.bombCharges : 1,
    bombMeter: typeof s.bombMeter === 'number' ? s.bombMeter : 0,
    rotateCharges: typeof s.rotateCharges === 'number' ? s.rotateCharges : 3,
    refreshCharges: typeof s.refreshCharges === 'number' ? s.refreshCharges : 1,
    feverMeter: typeof s.feverMeter === 'number' ? s.feverMeter : 0,
    feverTurns: typeof s.feverTurns === 'number' ? s.feverTurns : 0,
    movesPlayed: typeof s.movesPlayed === 'number' ? s.movesPlayed : 0,
    stage: 1,
    gemsCollected: 0,
  };
}

export function savePersistedData(data: PersistedData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota full or blocked
  }
}
