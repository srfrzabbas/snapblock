import {
  BOARD_SIZE,
  STAR_BONUS_POINTS,
  type AdventureStage,
  type Board,
  type ClearedCellInfo,
  type LaserBeamEvent,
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
      ice: cell.ice,
      star: cell.star,
    };
  }
  return board;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

/**
 * Rotates a polyomino matrix 90° clockwise.
 */
export function rotatePieceCW(piece: TrayPiece): TrayPiece {
  const rows = piece.matrix.length;
  const cols = piece.matrix[0].length;
  const rotated: number[][] = Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => piece.matrix[rows - 1 - r][c]),
  );
  return {
    ...piece,
    matrix: rotated,
    rows: rotated.length,
    cols: rotated[0].length,
  };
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
 * Applies a placement onto the board, cracks 2-hit ice blocks (or shatters cracked/normal bricks),
 * collects gems & bonus star bricks, and returns rich FX metadata.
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

  const visited = new Set<string>();
  const clearedCells: ClearedCellInfo[] = [];
  const laserQueue: LaserBeamEvent[] = [];
  const firedLasers = new Set<string>();
  const laserBeams: LaserBeamEvent[] = [];
  let gemsCollected = 0;
  let starsCollected = 0;
  let iceCracked = 0;
  let iceBroken = 0;
  let laserChains = 0;

  const processCoord = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (visited.has(key)) return;
    visited.add(key);
    const cell = nextBoard[r][c];
    if (!cell) return;

    if (cell.ice === 2) {
      // First clear cracks the ice layer instead of removing the brick
      nextBoard[r][c] = { ...cell, ice: 1, stamp };
      iceCracked++;
      clearedCells.push({
        r,
        c,
        color: cell.color,
        gem: false,
        star: false,
        crackedIce: true,
      });
      return;
    }

    const isGem = Boolean(cell.gem);
    const isStar = Boolean(cell.star);
    const laserDir = cell.laser;
    if (cell.ice === 1) iceBroken++;
    if (isGem) gemsCollected++;
    if (isStar) starsCollected++;

    if (laserDir && !firedLasers.has(`${laserDir}:${laserDir === 'h' ? r : c}`)) {
      const idx = laserDir === 'h' ? r : c;
      firedLasers.add(`${laserDir}:${idx}`);
      const evt: LaserBeamEvent = { axis: laserDir, index: idx, originR: r, originC: c };
      laserQueue.push(evt);
      laserBeams.push(evt);
      laserChains++;
    }

    clearedCells.push({
      r,
      c,
      color: cell.color,
      gem: isGem,
      star: isStar,
      crackedIce: false,
      laserFired: laserDir,
    });
    nextBoard[r][c] = null;
  };

  for (const r of clearedRows) {
    for (let c = 0; c < BOARD_SIZE; c++) processCoord(r, c);
  }
  for (const c of clearedCols) {
    for (let r = 0; r < BOARD_SIZE; r++) processCoord(r, c);
  }

  // Chain-resolve any triggered laser bricks (capped safely by board bounds)
  while (laserQueue.length > 0) {
    const evt = laserQueue.shift()!;
    if (evt.axis === 'h') {
      for (let c = 0; c < BOARD_SIZE; c++) processCoord(evt.index, c);
    } else {
      for (let r = 0; r < BOARD_SIZE; r++) processCoord(r, evt.index);
    }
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
    starsCollected,
    iceCracked,
    iceBroken,
    laserChains,
    laserBeams,
    isAllClear,
    placedCount,
  };
}

/**
 * 3x3 bomb blast forcefully shatters all bricks inside its radius (including intact ice).
 */
export function applyBombBlast(
  board: Board,
  centerRow: number,
  centerCol: number,
): {
  nextBoard: Board;
  clearedCells: ClearedCellInfo[];
  gemsCollected: number;
  starsCollected: number;
  isAllClear: boolean;
} {
  const nextBoard = cloneBoard(board);
  const clearedCells: ClearedCellInfo[] = [];
  let gemsCollected = 0;
  let starsCollected = 0;

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = centerRow + dr;
      const c = centerCol + dc;
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) continue;
      const cell = nextBoard[r][c];
      if (!cell) continue;
      const isGem = Boolean(cell.gem);
      const isStar = Boolean(cell.star);
      if (isGem) gemsCollected++;
      if (isStar) starsCollected++;
      clearedCells.push({
        r,
        c,
        color: cell.color,
        gem: isGem,
        star: isStar,
        crackedIce: false,
      });
      nextBoard[r][c] = null;
    }
  }

  const isAllClear =
    clearedCells.length > 0 &&
    nextBoard.every((row) => row.every((cell) => cell === null));

  return { nextBoard, clearedCells, gemsCollected, starsCollected, isAllClear };
}

/**
 * Occasionally stamps a shimmering Star bonus brick onto an existing occupied normal cell in Classic mode.
 */
export function maybeSpawnClassicStar(board: Board, stamp: number): Board {
  let hasStar = false;
  const candidates: { r: number; c: number }[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      if (cell.star) hasStar = true;
      else if (!cell.gem && !cell.ice) candidates.push({ r, c });
    }
  }
  if (hasStar || candidates.length < 3) return board;
  const next = cloneBoard(board);
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const cell = next[pick.r][pick.c];
  if (cell) next[pick.r][pick.c] = { ...cell, star: true, stamp };
  return next;
}

/**
 * Stamps a glowing Plasma Laser brick ('h' or 'v') onto a board cell.
 * Clearing its line fires a chain-reaction beam slicing the entire row or column.
 */
export function maybeSpawnLaserBrick(
  board: Board,
  stamp: number,
  forceAxis?: 'h' | 'v',
): Board {
  let laserCount = 0;
  const candidates: { r: number; c: number }[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      if (cell.laser) laserCount++;
      else if (!cell.gem && !cell.ice && !cell.star) candidates.push({ r, c });
    }
  }
  if (laserCount >= 2 || candidates.length < 4) return board;
  const next = cloneBoard(board);
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const cell = next[pick.r][pick.c];
  if (cell) {
    const axis: 'h' | 'v' = forceAxis ?? (Math.random() < 0.5 ? 'h' : 'v');
    next[pick.r][pick.c] = { ...cell, laser: axis, stamp };
  }
  return next;
}

export function canPieceFitAnywhere(board: Board, piece: TrayPiece): boolean {
  if (piece.used) return false;
  for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
    for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
      if (canPlacePiece(board, piece, r, c)) return true;
    }
  }
  return false;
}

export function hasAnyValidMove(board: Board, tray: TrayPiece[]): boolean {
  return tray.some((piece) => !piece.used && canPieceFitAnywhere(board, piece));
}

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
 * Calculates arcade scoring with line multipliers, combo streaks, Star bonuses,
 * All-Clear bonus, and 2x Fever multiplier.
 */
export function calculateScore(
  placedCount: number,
  linesCount: number,
  comboStreak: number,
  isAllClear: boolean,
  starsCollected = 0,
  isFever = false,
): {
  total: number;
  placementPts: number;
  linePts: number;
  comboBonus: number;
  starBonus: number;
  allClearBonus: number;
} {
  const multiplier = isFever ? 2 : 1;
  const placementPts = placedCount * multiplier;
  if (linesCount === 0) {
    return {
      total: placementPts,
      placementPts,
      linePts: 0,
      comboBonus: 0,
      starBonus: 0,
      allClearBonus: 0,
    };
  }
  const linePts = (linesCount * 10 * linesCount + (linesCount > 1 ? linesCount * 8 : 0)) * multiplier;
  const comboBonus = comboStreak > 1 ? (comboStreak - 1) * 18 * linesCount * multiplier : 0;
  const starBonus = starsCollected * STAR_BONUS_POINTS * multiplier;
  const allClearBonus = isAllClear ? 300 * multiplier : 0;
  return {
    total: placementPts + linePts + comboBonus + starBonus + allClearBonus,
    placementPts,
    linePts,
    comboBonus,
    starBonus,
    allClearBonus,
  };
}
