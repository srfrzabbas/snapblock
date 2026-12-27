import {
  BOARD_SIZE,
  type AdventureStage,
  type BlockColor,
  type Board,
  type PlacementResult,
  type TrayPiece,
} from './types';

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
}

export function createStageBoard(stage: AdventureStage): Board {
  const board = createEmptyBoard();
  for (const cell of stage.layout) {
    board[cell.r][cell.c] = {
      color: cell.color,
      stamp: 1,
      gem: cell.gem,
    };
  }
  return board;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function canPlacePiece(
  board: Board,
  piece: Pick<TrayPiece, 'matrix'>,
  anchorRow: number,
  anchorCol: number,
): boolean {
  const { matrix } = piece;
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const br = anchorRow + r;
      const bc = anchorCol + c;
      if (br < 0 || br >= BOARD_SIZE || bc < 0 || bc >= BOARD_SIZE) {
        return false;
      }
      if (board[br][bc] !== null) return false;
    }
  }
  return true;
}

/**
 * Predicts which rows and columns would become completely full if this piece were placed.
 */
export function getPreviewClears(
  board: Board,
  piece: Pick<TrayPiece, 'matrix'>,
  anchorRow: number,
  anchorCol: number,
): { rows: number[]; cols: number[] } {
  const temp = cloneBoard(board);
  for (let r = 0; r < piece.matrix.length; r++) {
    for (let c = 0; c < piece.matrix[r].length; c++) {
      if (!piece.matrix[r][c]) continue;
      temp[anchorRow + r][anchorCol + c] = { color: 'cyan', stamp: 0 };
    }
  }
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    if (temp[r].every((cell) => cell !== null)) rows.push(r);
  }
  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (temp[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

/**
 * Applies a placement onto the board, clears completed rows/columns, and returns rich FX metadata.
 */
export function applyPlacement(
  board: Board,
  piece: TrayPiece,
  anchorRow: number,
  anchorCol: number,
  stamp: number,
): PlacementResult {
  const nextBoard = cloneBoard(board);
  let placedCount = 0;

  for (let r = 0; r < piece.matrix.length; r++) {
    for (let c = 0; c < piece.matrix[r].length; c++) {
      if (!piece.matrix[r][c]) continue;
      nextBoard[anchorRow + r][anchorCol + c] = {
        color: piece.color,
        stamp,
      };
      placedCount++;
    }
  }

  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    if (nextBoard[r].every((cell) => cell !== null)) clearedRows.push(r);
  }

  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (nextBoard[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  const clearedKeySet = new Set<string>();
  const clearedCells: { r: number; c: number; color: BlockColor; gem: boolean }[] = [];
  let gemsCollected = 0;

  for (const r of clearedRows) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const key = `${r},${c}`;
      if (clearedKeySet.has(key)) continue;
      clearedKeySet.add(key);
      const cell = nextBoard[r][c];
      if (cell) {
        const isGem = Boolean(cell.gem);
        if (isGem) gemsCollected++;
        clearedCells.push({ r, c, color: cell.color, gem: isGem });
      }
    }
  }

  for (const c of clearedCols) {
    for (let r = 0; r < BOARD_SIZE; r++) {
      const key = `${r},${c}`;
      if (clearedKeySet.has(key)) continue;
      clearedKeySet.add(key);
      const cell = nextBoard[r][c];
      if (cell) {
        const isGem = Boolean(cell.gem);
        if (isGem) gemsCollected++;
        clearedCells.push({ r, c, color: cell.color, gem: isGem });
      }
    }
  }

  for (const cell of clearedCells) {
    nextBoard[cell.r][cell.c] = null;
  }

  const isAllClear =
    clearedCells.length > 0 &&
    nextBoard.every((row) => row.every((cell) => cell === null));

  return {
    nextBoard,
    clearedRows,
    clearedCols,
    clearedCells,
    gemsCollected,
    isAllClear,
    placedCount,
  };
}

/**
 * 3x3 bomb blast clearing cells centered on (centerRow, centerCol).
 */
export function applyBombBlast(
  board: Board,
  centerRow: number,
  centerCol: number,
): {
  nextBoard: Board;
  clearedCells: { r: number; c: number; color: BlockColor; gem: boolean }[];
  gemsCollected: number;
  isAllClear: boolean;
} {
  const nextBoard = cloneBoard(board);
  const clearedCells: { r: number; c: number; color: BlockColor; gem: boolean }[] = [];
  let gemsCollected = 0;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = centerRow + dr;
      const c = centerCol + dc;
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) continue;
      const cell = nextBoard[r][c];
      if (cell) {
        const isGem = Boolean(cell.gem);
        if (isGem) gemsCollected++;
        clearedCells.push({ r, c, color: cell.color, gem: isGem });
        nextBoard[r][c] = null;
      }
    }
  }

  const isAllClear =
    clearedCells.length > 0 &&
    nextBoard.every((row) => row.every((cell) => cell === null));

  return { nextBoard, clearedCells, gemsCollected, isAllClear };
}

/**
 * Checks if a specific tray piece can fit anywhere on the board.
 */
export function canPieceFitAnywhere(board: Board, piece: TrayPiece): boolean {
  if (piece.used) return false;
  for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
    for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
      if (canPlacePiece(board, piece, r, c)) return true;
    }
  }
  return false;
}

/**
 * Returns true if at least one unused piece in the tray can be placed on the board.
 */
export function hasAnyValidMove(board: Board, tray: TrayPiece[]): boolean {
  return tray.some((piece) => !piece.used && canPieceFitAnywhere(board, piece));
}

/**
 * Forgiving magnetic snap: given a floating row/col origin, returns the closest
 * valid (row, col) within maxDistance cells, or null if none exist.
 */
export function findMagneticSnap(
  board: Board,
  piece: TrayPiece,
  rawRow: number,
  rawCol: number,
  maxDistance = 0.72,
): { row: number; col: number; valid: boolean } {
  const baseRow = Math.round(rawRow);
  const baseCol = Math.round(rawCol);

  if (canPlacePiece(board, piece, baseRow, baseCol)) {
    return { row: baseRow, col: baseCol, valid: true };
  }

  // Search nearest valid neighbor within forgiving touch margin
  let bestRow: number | null = null;
  let bestCol: number | null = null;
  let bestDist = Infinity;

  for (let r = Math.floor(rawRow) - 1; r <= Math.ceil(rawRow) + 1; r++) {
    for (let c = Math.floor(rawCol) - 1; c <= Math.ceil(rawCol) + 1; c++) {
      if (!canPlacePiece(board, piece, r, c)) continue;
      const dist = Math.hypot(r - rawRow, c - rawCol);
      if (dist <= maxDistance && dist < bestDist) {
        bestDist = dist;
        bestRow = r;
        bestCol = c;
      }
    }
  }

  if (bestRow !== null && bestCol !== null) {
    return { row: bestRow, col: bestCol, valid: true };
  }

  // Clamp inside bounds for invalid red ghost hint
  const clampedR = Math.max(0, Math.min(BOARD_SIZE - piece.rows, baseRow));
  const clampedC = Math.max(0, Math.min(BOARD_SIZE - piece.cols, baseCol));
  const outOfRange =
    baseRow < -1 ||
    baseCol < -1 ||
    baseRow > BOARD_SIZE - piece.rows + 1 ||
    baseCol > BOARD_SIZE - piece.cols + 1;

  if (outOfRange) {
    return { row: -99, col: -99, valid: false };
  }
  return { row: clampedR, col: clampedC, valid: false };
}

/**
 * Calculates crisp arcade scoring with line multipliers, combo streaks, and All-Clear bonus.
 */
export function calculateScore(
  placedCount: number,
  linesCount: number,
  comboStreak: number,
  isAllClear: boolean,
): {
  total: number;
  placementPts: number;
  linePts: number;
  comboBonus: number;
  allClearBonus: number;
} {
  const placementPts = placedCount;
  if (linesCount === 0) {
    return {
      total: placementPts,
      placementPts,
      linePts: 0,
      comboBonus: 0,
      allClearBonus: 0,
    };
  }
  const linePts = linesCount * 10 * linesCount + (linesCount > 1 ? linesCount * 8 : 0);
  const comboBonus = comboStreak > 1 ? (comboStreak - 1) * 18 * linesCount : 0;
  const allClearBonus = isAllClear ? 300 : 0;
  return {
    total: placementPts + linePts + comboBonus + allClearBonus,
    placementPts,
    linePts,
    comboBonus,
    allClearBonus,
  };
}
