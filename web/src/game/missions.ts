import {
  BOARD_SIZE,
  type Board,
  type Mission,
  type MissionType,
  type TrayPiece,
} from './types';
import { canPlacePiece, getPreviewClears } from './engine';

const RANK_TITLES = [
  'Starter',
  'Builder',
  'Snapper',
  'Breaker',
  'Chain Ace',
  'Grid Pro',
  'Strategist',
  'Master',
  'Champion',
  'Legend',
];

export function xpForRank(rank: number): number {
  return 180 + (rank - 1) * 95;
}

export function getRankInfo(totalXp: number): {
  rank: number;
  title: string;
  currentXp: number;
  neededXp: number;
  progressPct: number;
} {
  let rank = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpForRank(rank)) {
    remaining -= xpForRank(rank);
    rank++;
  }
  const neededXp = xpForRank(rank);
  const title = RANK_TITLES[Math.min(RANK_TITLES.length - 1, rank - 1)];
  return {
    rank,
    title,
    currentXp: remaining,
    neededXp,
    progressPct: Math.min(100, Math.round((remaining / neededXp) * 100)),
  };
}

interface MissionTemplate {
  type: MissionType;
  label: (target: number) => string;
  targets: number[];
  rewardBonus: number;
  rewardBooster: 'bomb' | 'rotate' | 'swap' | 'undo';
}

const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    type: 'clear_lines',
    label: (t) => `Clear ${t} lines`,
    targets: [3, 5, 8],
    rewardBonus: 90,
    rewardBooster: 'rotate',
  },
  {
    type: 'place_pieces',
    label: (t) => `Place ${t} pieces`,
    targets: [8, 12],
    rewardBonus: 70,
    rewardBooster: 'undo',
  },
  {
    type: 'reach_combo',
    label: (t) => `Hit a ×${t} combo`,
    targets: [2, 3],
    rewardBonus: 120,
    rewardBooster: 'bomb',
  },
  {
    type: 'double_clear',
    label: (t) => `Score ${t} double clear${t > 1 ? 's' : ''}`,
    targets: [1, 2],
    rewardBonus: 130,
    rewardBooster: 'swap',
  },
  {
    type: 'score_points',
    label: (t) => `Earn ${t} points`,
    targets: [250, 450, 700],
    rewardBonus: 100,
    rewardBooster: 'rotate',
  },
  {
    type: 'ignite_fever',
    label: () => 'Ignite Fever mode',
    targets: [1],
    rewardBonus: 160,
    rewardBooster: 'bomb',
  },
];

let missionUid = 1;

export function generateMission(excludeTypes: MissionType[] = []): Mission {
  const pool = MISSION_TEMPLATES.filter((t) => !excludeTypes.includes(t.type));
  const list = pool.length > 0 ? pool : MISSION_TEMPLATES;
  const tpl = list[Math.floor(Math.random() * list.length)];
  const target = tpl.targets[Math.floor(Math.random() * tpl.targets.length)];
  return {
    id: `m_${missionUid++}_${Date.now().toString(36)}`,
    type: tpl.type,
    label: tpl.label(target),
    target,
    progress: 0,
    rewardBonus: tpl.rewardBonus,
    rewardBooster: tpl.rewardBooster,
  };
}

export function generateInitialMissions(count = 3): Mission[] {
  const out: Mission[] = [];
  for (let i = 0; i < count; i++) {
    out.push(generateMission(out.map((m) => m.type)));
  }
  return out;
}

export interface HintMove {
  trayIndex: number;
  row: number;
  col: number;
  clearsCount: number;
}

/**
 * Evaluates every legal placement across all unused tray pieces and returns
 * the highest-value tactical move (prioritizing clears, gems, stars, and low crowding).
 */
export function findBestHintMove(board: Board, tray: TrayPiece[]): HintMove | null {
  let best: HintMove | null = null;
  let bestValue = -Infinity;

  tray.forEach((piece, trayIndex) => {
    if (piece.used) return;
    for (let r = 0; r <= BOARD_SIZE - piece.rows; r++) {
      for (let c = 0; c <= BOARD_SIZE - piece.cols; c++) {
        if (!canPlacePiece(board, piece, r, c)) continue;
        const clears = getPreviewClears(board, piece, r, c);
        const clearsCount = clears.rows.length + clears.cols.length;

        let value = piece.cellCount * 2 + clearsCount * 120;
        if (clearsCount >= 2) value += clearsCount * 90;

        // Reward clearing rows/cols that hold gems or bonus stars
        const rowSet = new Set(clears.rows);
        const colSet = new Set(clears.cols);
        if (clearsCount > 0) {
          for (let br = 0; br < BOARD_SIZE; br++) {
            for (let bc = 0; bc < BOARD_SIZE; bc++) {
              if (!rowSet.has(br) && !colSet.has(bc)) continue;
              const cell = board[br][bc];
              if (cell?.gem) value += 160;
              if (cell?.star) value += 110;
              if (cell?.ice) value += 50;
            }
          }
        }

        // Slightly favor hugging existing blocks or board edges so center stays open
        let touches = 0;
        for (let pr = 0; pr < piece.rows; pr++) {
          for (let pc = 0; pc < piece.cols; pc++) {
            if (!piece.matrix[pr][pc]) continue;
            const br = r + pr;
            const bc = c + pc;
            if (br === 0 || br === BOARD_SIZE - 1) touches += 1;
            if (bc === 0 || bc === BOARD_SIZE - 1) touches += 1;
            const dirs = [
              [br - 1, bc],
              [br + 1, bc],
              [br, bc - 1],
              [br, bc + 1],
            ];
            for (const [nr, nc] of dirs) {
              if (
                nr >= 0 &&
                nr < BOARD_SIZE &&
                nc >= 0 &&
                nc < BOARD_SIZE &&
                board[nr][nc] !== null
              ) {
                touches += 1.5;
              }
            }
          }
        }
        value += touches * 1.8;

        if (value > bestValue) {
          bestValue = value;
          best = { trayIndex, row: r, col: c, clearsCount };
        }
      }
    }
  });

  return best;
}

export function getComboHypeWord(linesCount: number, combo: number): string | undefined {
  if (combo >= 6) return 'UNSTOPPABLE!';
  if (combo >= 4 || linesCount >= 4) return 'LEGENDARY!';
  if (linesCount === 3) return 'AMAZING!';
  if (combo >= 3) return 'AWESOME!';
  if (linesCount === 2) return 'DOUBLE!';
  if (combo === 2) return 'GREAT!';
  return undefined;
}
