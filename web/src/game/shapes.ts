import {
  BOARD_SIZE,
  type BlockColor,
  type Board,
  type ColorPalette,
  type PieceDef,
  type TrayPiece,
} from './types';

export const BLOCK_PALETTES: Record<BlockColor, ColorPalette> = {
  coral: {
    id: 'coral',
    label: 'Coral',
    base: '#F05A5B',
    light: '#FF8687',
    dark: '#C4383C',
    edge: '#9E262B',
    ghost: 'rgba(240, 90, 91, 0.34)',
    particle: '#FF7576',
    symbol: 'diamond',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    base: '#F59E0B',
    light: '#FCD34D',
    dark: '#C77106',
    edge: '#9A5404',
    ghost: 'rgba(245, 158, 11, 0.34)',
    particle: '#FBBF24',
    symbol: 'circle',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    base: '#10B981',
    light: '#5EEAD4',
    dark: '#06865D',
    edge: '#066647',
    ghost: 'rgba(16, 185, 129, 0.34)',
    particle: '#34D399',
    symbol: 'triangle',
  },
  cyan: {
    id: 'cyan',
    label: 'Sky',
    base: '#0EA5E9',
    light: '#7DD3FC',
    dark: '#0377B5',
    edge: '#055B8A',
    ghost: 'rgba(14, 165, 233, 0.34)',
    particle: '#38BDF8',
    symbol: 'square',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    base: '#4F7CFF',
    light: '#8EB0FF',
    dark: '#3057CC',
    edge: '#21409C',
    ghost: 'rgba(79, 124, 255, 0.34)',
    particle: '#7398FF',
    symbol: 'ring',
  },
  berry: {
    id: 'berry',
    label: 'Berry',
    base: '#D946EF',
    light: '#F0ABFC',
    dark: '#A21CAF',
    edge: '#7E158A',
    ghost: 'rgba(217, 70, 239, 0.34)',
    particle: '#E879F9',
    symbol: 'plus',
  },
};

export const COLOR_ORDER: BlockColor[] = [
  'coral',
  'amber',
  'emerald',
  'cyan',
  'cobalt',
  'berry',
];

function makePiece(
  id: string,
  matrix: number[][],
  weight: number,
  tier: 'small' | 'medium' | 'large',
): PieceDef {
  const size = matrix.reduce(
    (sum, row) => sum + row.reduce((rSum, cell) => rSum + (cell ? 1 : 0), 0),
    0,
  );
  return { id, matrix, size, weight, tier };
}

export const PIECE_LIBRARY: PieceDef[] = [
  // Small / Clutch pieces
  makePiece('dot', [[1]], 1.4, 'small'),
  makePiece('dom_h', [[1, 1]], 2.1, 'small'),
  makePiece('dom_v', [[1], [1]], 2.1, 'small'),
  makePiece(
    'tri_corner_tl',
    [
      [1, 1],
      [1, 0],
    ],
    2.2,
    'small',
  ),
  makePiece(
    'tri_corner_tr',
    [
      [1, 1],
      [0, 1],
    ],
    2.2,
    'small',
  ),
  makePiece(
    'tri_corner_bl',
    [
      [1, 0],
      [1, 1],
    ],
    2.2,
    'small',
  ),
  makePiece(
    'tri_corner_br',
    [
      [0, 1],
      [1, 1],
    ],
    2.2,
    'small',
  ),

  // Medium pieces
  makePiece('bar3_h', [[1, 1, 1]], 3.0, 'medium'),
  makePiece('bar3_v', [[1], [1], [1]], 3.0, 'medium'),
  makePiece('bar4_h', [[1, 1, 1, 1]], 2.4, 'medium'),
  makePiece('bar4_v', [[1], [1], [1], [1]], 2.4, 'medium'),
  makePiece(
    'sq2',
    [
      [1, 1],
      [1, 1],
    ],
    3.6,
    'medium',
  ),
  makePiece(
    't_up',
    [
      [0, 1, 0],
      [1, 1, 1],
    ],
    2.0,
    'medium',
  ),
  makePiece(
    't_down',
    [
      [1, 1, 1],
      [0, 1, 0],
    ],
    2.0,
    'medium',
  ),
  makePiece(
    't_left',
    [
      [0, 1],
      [1, 1],
      [0, 1],
    ],
    1.9,
    'medium',
  ),
  makePiece(
    't_right',
    [
      [1, 0],
      [1, 1],
      [1, 0],
    ],
    1.9,
    'medium',
  ),
  makePiece(
    'l4_1',
    [
      [1, 0],
      [1, 0],
      [1, 1],
    ],
    2.0,
    'medium',
  ),
  makePiece(
    'l4_2',
    [
      [0, 1],
      [0, 1],
      [1, 1],
    ],
    2.0,
    'medium',
  ),
  makePiece(
    'l4_3',
    [
      [1, 1],
      [1, 0],
      [1, 0],
    ],
    1.9,
    'medium',
  ),
  makePiece(
    'l4_4',
    [
      [1, 1],
      [0, 1],
      [0, 1],
    ],
    1.9,
    'medium',
  ),
  makePiece(
    's_h',
    [
      [0, 1, 1],
      [1, 1, 0],
    ],
    1.6,
    'medium',
  ),
  makePiece(
    'z_h',
    [
      [1, 1, 0],
      [0, 1, 1],
    ],
    1.6,
    'medium',
  ),
  makePiece(
    's_v',
    [
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    1.5,
    'medium',
  ),
  makePiece(
    'z_v',
    [
      [0, 1],
      [1, 1],
      [1, 0],
    ],
    1.5,
    'medium',
  ),

  // Large high-reward pieces
  makePiece('bar5_h', [[1, 1, 1, 1, 1]], 1.4, 'large'),
  makePiece('bar5_v', [[1], [1], [1], [1], [1]], 1.4, 'large'),
  makePiece(
    'sq3',
    [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    1.5,
    'large',
  ),
  makePiece(
    'rect_2x3',
    [
      [1, 1, 1],
      [1, 1, 1],
    ],
    1.3,
    'large',
  ),
  makePiece(
    'rect_3x2',
    [
      [1, 1],
      [1, 1],
      [1, 1],
    ],
    1.3,
    'large',
  ),
  makePiece(
    'corner3_tl',
    [
      [1, 1, 1],
      [1, 0, 0],
      [1, 0, 0],
    ],
    1.35,
    'large',
  ),
  makePiece(
    'corner3_tr',
    [
      [1, 1, 1],
      [0, 0, 1],
      [0, 0, 1],
    ],
    1.35,
    'large',
  ),
  makePiece(
    'corner3_bl',
    [
      [1, 0, 0],
      [1, 0, 0],
      [1, 1, 1],
    ],
    1.35,
    'large',
  ),
  makePiece(
    'corner3_br',
    [
      [0, 0, 1],
      [0, 0, 1],
      [1, 1, 1],
    ],
    1.35,
    'large',
  ),
];

let uidCounter = 1;

function canPlaceMatrix(
  board: Board,
  matrix: number[][],
  row: number,
  col: number,
): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const br = row + r;
      const bc = col + c;
      if (br < 0 || br >= BOARD_SIZE || bc < 0 || bc >= BOARD_SIZE) {
        return false;
      }
      if (board[br][bc] !== null) return false;
    }
  }
  return true;
}

function matrixFitsAnywhere(board: Board, matrix: number[][]): boolean {
  const rows = matrix.length;
  const cols = matrix[0].length;
  for (let r = 0; r <= BOARD_SIZE - rows; r++) {
    for (let c = 0; c <= BOARD_SIZE - cols; c++) {
      if (canPlaceMatrix(board, matrix, r, c)) return true;
    }
  }
  return false;
}

function boardOccupancyRatio(board: Board): number {
  let filled = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== null) filled++;
    }
  }
  return filled / (BOARD_SIZE * BOARD_SIZE);
}

function weightedPick(pool: PieceDef[]): PieceDef {
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let r = Math.random() * total;
  for (const piece of pool) {
    r -= piece.weight;
    if (r <= 0) return piece;
  }
  return pool[pool.length - 1];
}

function toTrayPiece(
  def: PieceDef,
  color: BlockColor,
  dealIndex: number,
): TrayPiece {
  return {
    uid: `p_${uidCounter++}_${Date.now().toString(36)}`,
    shapeId: def.id,
    matrix: def.matrix,
    color,
    rows: def.matrix.length,
    cols: def.matrix[0].length,
    cellCount: def.size,
    used: false,
    dealIndex,
  };
}

/**
 * Smart board-aware 3-piece generator tuned like top Android block puzzles:
 * - Guarantees distinct, vibrant colors across the tray
 * - Avoids flooding a crowded board with three huge unplaceable shapes
 * - Ensures at least one piece can fit whenever any small shape fits on the board
 */
export function generateSmartTray(board: Board): TrayPiece[] {
  const fill = boardOccupancyRatio(board);
  const shuffledColors = [...COLOR_ORDER].sort(() => Math.random() - 0.5);
  const trayColors: BlockColor[] = [
    shuffledColors[0],
    shuffledColors[1],
    shuffledColors[2],
  ];

  // Dynamically tilt piece distribution based on board density
  const buildPool = (preferSmall: boolean): PieceDef[] => {
    if (preferSmall || fill > 0.68) {
      return PIECE_LIBRARY.filter((p) => p.tier !== 'large');
    }
    if (fill > 0.52) {
      return PIECE_LIBRARY.map((p) => ({
        ...p,
        weight:
          p.tier === 'large'
            ? p.weight * 0.45
            : p.tier === 'small'
              ? p.weight * 1.45
              : p.weight,
      }));
    }
    return PIECE_LIBRARY;
  };

  // Pick 3 unique shapes when possible
  const chosen: PieceDef[] = [];
  const primaryPool = buildPool(false);
  let guard = 0;

  while (chosen.length < 3 && guard < 40) {
    guard++;
    const candidate = weightedPick(primaryPool);
    // Avoid giving two identical large pieces in the same hand
    if (
      chosen.some((c) => c.id === candidate.id) &&
      (candidate.tier === 'large' || guard < 20)
    ) {
      continue;
    }
    // Keep at most 1 huge 3x3 / 5-bar / 2x3 piece when board is moderately full
    if (
      fill > 0.35 &&
      candidate.tier === 'large' &&
      chosen.some((c) => c.tier === 'large')
    ) {
      continue;
    }
    chosen.push(candidate);
  }

  while (chosen.length < 3) {
    chosen.push(weightedPick(PIECE_LIBRARY.filter((p) => p.tier !== 'large')));
  }

  // Fair-play check: if NONE of the 3 pieces fit, swap one for a fitting piece
  const anyFits = chosen.some((def) => matrixFitsAnywhere(board, def.matrix));
  if (!anyFits) {
    const fittingPool = PIECE_LIBRARY.filter((def) =>
      matrixFitsAnywhere(board, def.matrix),
    );
    if (fittingPool.length > 0) {
      const clutch = weightedPick(fittingPool);
      const replaceIdx = Math.floor(Math.random() * 3);
      chosen[replaceIdx] = clutch;
    }
  } else if (fill > 0.56) {
    // Also ensure at least one small/medium piece fits nicely
    const smallFitting = chosen.some(
      (def) => def.tier !== 'large' && matrixFitsAnywhere(board, def.matrix),
    );
    if (!smallFitting) {
      const fittingSmall = PIECE_LIBRARY.filter(
        (def) =>
          def.tier === 'small' && matrixFitsAnywhere(board, def.matrix),
      );
      if (fittingSmall.length > 0) {
        chosen[Math.floor(Math.random() * 3)] = weightedPick(fittingSmall);
      }
    }
  }

  return chosen.map((def, idx) => toTrayPiece(def, trayColors[idx], idx));
}

/**
 * Decorative static board for the Title screen preview so the app immediately pops.
 */
export function buildShowcaseBoard(): Board {
  const board: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
  const pattern: [number, number, BlockColor][] = [
    [1, 1, 'amber'], [1, 2, 'amber'], [2, 1, 'amber'],
    [1, 5, 'cyan'], [1, 6, 'cyan'], [2, 6, 'cyan'],
    [2, 3, 'coral'], [2, 4, 'coral'], [3, 3, 'coral'], [3, 4, 'coral'],
    [4, 1, 'emerald'], [4, 2, 'emerald'], [5, 2, 'emerald'],
    [4, 5, 'cobalt'], [4, 6, 'cobalt'], [5, 5, 'cobalt'],
    [5, 3, 'berry'], [5, 4, 'berry'], [6, 3, 'berry'], [6, 4, 'berry'],
    [6, 1, 'cyan'], [6, 6, 'amber'],
  ];
  for (const [r, c, color] of pattern) {
    board[r][c] = { color, stamp: 1 };
  }
  return board;
}
