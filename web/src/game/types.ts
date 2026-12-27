export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export type GameMode = 'classic' | 'adventure' | 'daily';

export type ThemeId = 'midnight' | 'emerald' | 'obsidian' | 'daylight';

export type BlockColor =
  | 'coral'
  | 'amber'
  | 'emerald'
  | 'cyan'
  | 'cobalt'
  | 'berry';

export interface ColorPalette {
  id: BlockColor;
  label: string;
  base: string;
  light: string;
  dark: string;
  edge: string;
  ghost: string;
  particle: string;
  symbol: 'circle' | 'diamond' | 'square' | 'triangle' | 'ring' | 'plus';
}

export interface BoardCell {
  color: BlockColor;
  /** Unique numeric token used to trigger crisp pop animation on placement */
  stamp: number;
  /** True for special target gems in Adventure & Daily modes */
  gem?: boolean;
  /** 2 = intact frosted ice block, 1 = cracked ice (breaks next clear) */
  ice?: 1 | 2;
  /** Bonus star brick: awards +75 pts and extra Fever charge when cleared */
  star?: boolean;
  /** Chain-reaction laser brick: slices full row ('h') or column ('v') when cleared */
  laser?: 'h' | 'v';
}

export type Board = (BoardCell | null)[][];

export type PieceMatrix = number[][];

export interface PieceDef {
  id: string;
  matrix: PieceMatrix;
  size: number;
  weight: number;
  tier: 'small' | 'medium' | 'large';
}

export interface TrayPiece {
  uid: string;
  shapeId: string;
  matrix: PieceMatrix;
  color: BlockColor;
  rows: number;
  cols: number;
  cellCount: number;
  used: boolean;
  dealIndex: number;
}

export interface ClearedCellInfo {
  r: number;
  c: number;
  color: BlockColor;
  gem: boolean;
  star: boolean;
  crackedIce: boolean;
  laserFired?: 'h' | 'v';
}

export interface LaserBeamEvent {
  axis: 'h' | 'v';
  index: number;
  originR: number;
  originC: number;
}

export interface PlacementResult {
  nextBoard: Board;
  clearedRows: number[];
  clearedCols: number[];
  clearedCells: ClearedCellInfo[];
  gemsCollected: number;
  starsCollected: number;
  iceCracked: number;
  iceBroken: number;
  laserChains: number;
  laserBeams: LaserBeamEvent[];
  isAllClear: boolean;
  placedCount: number;
}

export interface AdventureStage {
  stage: number;
  title: string;
  objectiveType: 'score' | 'gems';
  targetScore?: number;
  targetGems?: number;
  starThresholds?: [number, number, number];
  layout: {
    r: number;
    c: number;
    color: BlockColor;
    gem?: boolean;
    ice?: 1 | 2;
    star?: boolean;
  }[];
  dateKey?: string;
}

export interface DragState {
  trayIndex: number;
  piece: TrayPiece;
  clientX: number;
  clientY: number;
  pointerType: string;
  targetRow: number | null;
  targetCol: number | null;
  isValid: boolean;
  previewClearRows: number[];
  previewClearCols: number[];
}

export type AchievementId =
  | 'first_clear'
  | 'double_clear'
  | 'triple_clear'
  | 'combo_5'
  | 'all_clear'
  | 'fever_ignite'
  | 'lines_100'
  | 'score_3000';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
}

export interface SavedSession {
  mode: 'classic';
  board: Board;
  tray: TrayPiece[];
  score: number;
  combo: number;
  comboGrace: number;
  linesCleared: number;
  maxCombo: number;
  bombCharges: number;
  bombMeter: number;
  rotateCharges: number;
  refreshCharges: number;
  feverMeter: number;
  feverTurns: number;
  movesPlayed: number;
  stage: number;
  gemsCollected: number;
}

export type MissionType =
  | 'clear_lines'
  | 'place_pieces'
  | 'reach_combo'
  | 'double_clear'
  | 'score_points'
  | 'ignite_fever';

export interface Mission {
  id: string;
  type: MissionType;
  label: string;
  target: number;
  progress: number;
  rewardBonus: number;
  rewardBooster: 'bomb' | 'rotate' | 'swap' | 'undo';
}

export interface UndoSnapshot {
  board: Board;
  tray: TrayPiece[];
  score: number;
  combo: number;
  comboGrace: number;
  linesCleared: number;
  maxCombo: number;
  gemsCollected: number;
  movesPlayed: number;
  feverMeter: number;
  feverTurns: number;
  bombMeter: number;
}

export interface PersistedData {
  bestScore: number;
  maxComboAllTime: number;
  totalLinesCleared: number;
  highestStage: number;
  stageStars: Record<number, number>;
  dailyStreak: number;
  lastDailyDate: string | null;
  dailyCompletedDates: string[];
  achievements: AchievementId[];
  xp: number;
  missionsCompleted: number;
  theme: ThemeId;
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  classicSession: SavedSession | null;
}

export const BOARD_SIZE = 8;
export const COMBO_GRACE_MAX = 3;
export const BOMB_METER_MAX = 10;
export const MAX_BOMB_CHARGES = 2;
export const ROTATE_MAX_CHARGES = 4;
export const REFRESH_MAX_CHARGES = 2;
export const UNDO_MAX_CHARGES = 2;
export const FEVER_METER_MAX = 8;
export const FEVER_DURATION_TURNS = 6;
export const STAR_BONUS_POINTS = 75;
