export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export type GameMode = 'classic' | 'adventure';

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
  /** Subtle geometric glyph index for non-hue-only differentiation */
  symbol: 'circle' | 'diamond' | 'square' | 'triangle' | 'ring' | 'plus';
}

export interface BoardCell {
  color: BlockColor;
  /** Unique numeric token used to trigger crisp pop animation on placement */
  stamp: number;
  /** True for special target gems in Adventure mode */
  gem?: boolean;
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
  /** Whether a subtle gem marker appears on one cell in Adventure gem stages */
  dealIndex: number;
}

export interface PlacementResult {
  nextBoard: Board;
  clearedRows: number[];
  clearedCols: number[];
  clearedCells: { r: number; c: number; color: BlockColor; gem: boolean }[];
  gemsCollected: number;
  isAllClear: boolean;
  placedCount: number;
}

export interface AdventureStage {
  stage: number;
  title: string;
  objectiveType: 'score' | 'gems';
  targetScore?: number;
  targetGems?: number;
  layout: { r: number; c: number; color: BlockColor; gem?: boolean }[];
}

export interface DragState {
  trayIndex: number;
  piece: TrayPiece;
  clientX: number;
  clientY: number;
  pointerType: string;
  /** Anchor row/col on the 8x8 board if hovering a valid snap target */
  targetRow: number | null;
  targetCol: number | null;
  isValid: boolean;
  previewClearRows: number[];
  previewClearCols: number[];
}

export interface SavedSession {
  mode: GameMode;
  board: Board;
  tray: TrayPiece[];
  score: number;
  combo: number;
  comboGrace: number;
  linesCleared: number;
  maxCombo: number;
  bombCharges: number;
  bombMeter: number;
  stage: number;
  gemsCollected: number;
}

export interface PersistedData {
  bestScore: number;
  maxComboAllTime: number;
  totalLinesCleared: number;
  highestStage: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  classicSession: SavedSession | null;
}

export const BOARD_SIZE = 8;
export const COMBO_GRACE_MAX = 3;
export const BOMB_METER_MAX = 12; // lines needed to earn a 3x3 bomb charge
export const MAX_BOMB_CHARGES = 2;
