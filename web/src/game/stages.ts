import type { AdventureStage, BlockColor } from './types';

function cell(
  r: number,
  c: number,
  color: BlockColor,
  opts?: { gem?: boolean; ice?: 1 | 2; star?: boolean },
): AdventureStage['layout'][number] {
  return { r, c, color, ...opts };
}

export const ADVENTURE_STAGES: AdventureStage[] = [
  {
    stage: 1,
    title: 'First Spark',
    objectiveType: 'score',
    targetScore: 450,
    starThresholds: [450, 620, 820],
    layout: [
      cell(3, 2, 'cyan'), cell(3, 3, 'cyan', { star: true }), cell(3, 4, 'cyan'), cell(3, 5, 'cyan'),
      cell(4, 2, 'amber'), cell(4, 3, 'amber'), cell(4, 4, 'amber', { star: true }), cell(4, 5, 'amber'),
    ],
  },
  {
    stage: 2,
    title: 'Emerald Cross',
    objectiveType: 'gems',
    targetGems: 4,
    starThresholds: [220, 420, 680],
    layout: [
      cell(1, 3, 'emerald', { gem: true }), cell(1, 4, 'cobalt'),
      cell(3, 1, 'emerald', { gem: true }), cell(3, 6, 'emerald', { gem: true }),
      cell(6, 3, 'cobalt'), cell(6, 4, 'emerald', { gem: true }),
      cell(3, 3, 'cyan'), cell(3, 4, 'cyan', { star: true }), cell(4, 3, 'cyan', { star: true }), cell(4, 4, 'cyan'),
    ],
  },
  {
    stage: 3,
    title: 'Frost Pillars',
    objectiveType: 'score',
    targetScore: 950,
    starThresholds: [950, 1250, 1600],
    layout: [
      cell(1, 1, 'coral'), cell(2, 1, 'coral', { ice: 2 }), cell(3, 1, 'coral'), cell(4, 1, 'coral', { ice: 2 }), cell(5, 1, 'coral'),
      cell(1, 6, 'cobalt'), cell(2, 6, 'cobalt', { ice: 2 }), cell(3, 6, 'cobalt'), cell(4, 6, 'cobalt', { ice: 2 }), cell(5, 6, 'cobalt'),
      cell(6, 2, 'amber'), cell(6, 3, 'amber', { star: true }), cell(6, 4, 'amber', { star: true }), cell(6, 5, 'amber'),
    ],
  },
  {
    stage: 4,
    title: 'Ruby Vault',
    objectiveType: 'gems',
    targetGems: 6,
    starThresholds: [360, 640, 960],
    layout: [
      cell(1, 1, 'coral', { gem: true }), cell(1, 2, 'amber', { ice: 2 }), cell(1, 5, 'amber', { ice: 2 }), cell(1, 6, 'coral', { gem: true }),
      cell(2, 1, 'amber'), cell(2, 6, 'amber'),
      cell(3, 3, 'coral', { gem: true }), cell(3, 4, 'coral', { gem: true }),
      cell(4, 3, 'amber', { star: true }), cell(4, 4, 'amber', { star: true }),
      cell(5, 1, 'cyan'), cell(5, 6, 'cyan'),
      cell(6, 1, 'coral', { gem: true }), cell(6, 2, 'cyan', { ice: 2 }), cell(6, 5, 'cyan', { ice: 2 }), cell(6, 6, 'coral', { gem: true }),
    ],
  },
  {
    stage: 5,
    title: 'Sunburst',
    objectiveType: 'score',
    targetScore: 1450,
    starThresholds: [1450, 1850, 2350],
    layout: [
      cell(0, 3, 'amber'), cell(0, 4, 'amber'),
      cell(1, 2, 'coral', { ice: 2 }), cell(1, 5, 'coral', { ice: 2 }),
      cell(2, 1, 'amber'), cell(2, 6, 'amber'),
      cell(3, 0, 'coral'), cell(3, 3, 'emerald', { star: true }), cell(3, 4, 'emerald'), cell(3, 7, 'coral'),
      cell(4, 0, 'coral'), cell(4, 3, 'emerald'), cell(4, 4, 'emerald', { star: true }), cell(4, 7, 'coral'),
      cell(5, 1, 'amber'), cell(5, 6, 'amber'),
      cell(6, 2, 'coral', { ice: 2 }), cell(6, 5, 'coral', { ice: 2 }),
      cell(7, 3, 'amber'), cell(7, 4, 'amber'),
    ],
  },
  {
    stage: 6,
    title: 'Glacier Ring',
    objectiveType: 'gems',
    targetGems: 8,
    starThresholds: [480, 820, 1250],
    layout: [
      cell(1, 2, 'cyan', { gem: true }), cell(1, 3, 'cobalt', { ice: 2 }), cell(1, 4, 'cobalt', { ice: 2 }), cell(1, 5, 'cyan', { gem: true }),
      cell(2, 1, 'cyan', { gem: true }), cell(2, 6, 'cyan', { gem: true }),
      cell(3, 1, 'cobalt', { ice: 2 }), cell(3, 3, 'amber', { star: true }), cell(3, 6, 'cobalt', { ice: 2 }),
      cell(4, 1, 'cobalt', { ice: 2 }), cell(4, 4, 'amber', { star: true }), cell(4, 6, 'cobalt', { ice: 2 }),
      cell(5, 1, 'cyan', { gem: true }), cell(5, 6, 'cyan', { gem: true }),
      cell(6, 2, 'cyan', { gem: true }), cell(6, 3, 'cobalt', { ice: 2 }), cell(6, 4, 'cobalt', { ice: 2 }), cell(6, 5, 'cyan', { gem: true }),
    ],
  },
  {
    stage: 7,
    title: 'Checker Loft',
    objectiveType: 'score',
    targetScore: 1850,
    starThresholds: [1850, 2300, 2900],
    layout: [
      cell(1, 1, 'berry', { ice: 2 }), cell(1, 3, 'berry'), cell(1, 5, 'berry', { ice: 2 }),
      cell(2, 2, 'cyan', { star: true }), cell(2, 4, 'cyan'), cell(2, 6, 'cyan', { star: true }),
      cell(3, 1, 'berry'), cell(3, 3, 'berry', { ice: 2 }), cell(3, 5, 'berry'),
      cell(4, 2, 'cyan'), cell(4, 4, 'cyan', { ice: 2 }), cell(4, 6, 'cyan'),
      cell(5, 1, 'berry', { ice: 2 }), cell(5, 3, 'berry'), cell(5, 5, 'berry', { ice: 2 }),
      cell(6, 2, 'cyan', { star: true }), cell(6, 4, 'cyan'), cell(6, 6, 'cyan', { star: true }),
    ],
  },
  {
    stage: 8,
    title: 'Prism Steps',
    objectiveType: 'gems',
    targetGems: 8,
    starThresholds: [600, 980, 1450],
    layout: [
      cell(0, 0, 'amber', { gem: true }), cell(0, 1, 'coral', { ice: 2 }),
      cell(1, 1, 'amber', { gem: true }), cell(1, 2, 'coral', { star: true }),
      cell(2, 2, 'emerald', { gem: true }), cell(2, 3, 'cyan', { ice: 2 }),
      cell(3, 3, 'emerald', { gem: true }), cell(3, 4, 'cyan', { star: true }),
      cell(4, 4, 'cobalt', { gem: true }), cell(4, 5, 'berry', { ice: 2 }),
      cell(5, 5, 'cobalt', { gem: true }), cell(5, 6, 'berry', { star: true }),
      cell(6, 6, 'coral', { gem: true }), cell(6, 7, 'amber', { ice: 2 }),
      cell(7, 7, 'coral', { gem: true }),
    ],
  },
  {
    stage: 9,
    title: 'Twin Citadel',
    objectiveType: 'score',
    targetScore: 2200,
    starThresholds: [2200, 2750, 3400],
    layout: [
      cell(1, 1, 'cobalt', { ice: 2 }), cell(1, 2, 'cobalt'), cell(1, 5, 'berry'), cell(1, 6, 'berry', { ice: 2 }),
      cell(2, 1, 'cobalt'), cell(2, 2, 'amber', { star: true }), cell(2, 5, 'amber', { star: true }), cell(2, 6, 'berry'),
      cell(3, 1, 'cobalt', { ice: 2 }), cell(3, 2, 'cobalt'), cell(3, 5, 'berry'), cell(3, 6, 'berry', { ice: 2 }),
      cell(5, 1, 'emerald'), cell(5, 2, 'emerald', { ice: 2 }), cell(5, 5, 'coral', { ice: 2 }), cell(5, 6, 'coral'),
      cell(6, 1, 'emerald'), cell(6, 2, 'amber', { star: true }), cell(6, 5, 'amber', { star: true }), cell(6, 6, 'coral'),
    ],
  },
  {
    stage: 10,
    title: 'Crown Jewel',
    objectiveType: 'gems',
    targetGems: 10,
    starThresholds: [780, 1250, 1850],
    layout: [
      cell(0, 2, 'amber', { gem: true }), cell(0, 5, 'amber', { gem: true }),
      cell(1, 1, 'coral', { gem: true }), cell(1, 3, 'cobalt', { ice: 2 }), cell(1, 4, 'cobalt', { ice: 2 }), cell(1, 6, 'coral', { gem: true }),
      cell(2, 2, 'cyan', { star: true }), cell(2, 5, 'cyan', { star: true }),
      cell(3, 3, 'emerald', { gem: true }), cell(3, 4, 'emerald', { gem: true }),
      cell(4, 1, 'berry', { ice: 2 }), cell(4, 3, 'amber', { star: true }), cell(4, 4, 'amber', { star: true }), cell(4, 6, 'berry', { ice: 2 }),
      cell(5, 1, 'cyan', { gem: true }), cell(5, 6, 'cyan', { gem: true }),
      cell(6, 2, 'cobalt', { gem: true }), cell(6, 3, 'coral', { ice: 2 }), cell(6, 4, 'coral', { ice: 2 }), cell(6, 5, 'cobalt', { gem: true }),
    ],
  },
  {
    stage: 11,
    title: 'Starfall Grid',
    objectiveType: 'score',
    targetScore: 2600,
    starThresholds: [2600, 3250, 4000],
    layout: [
      cell(0, 0, 'amber', { star: true }), cell(0, 7, 'amber', { star: true }),
      cell(1, 1, 'cyan', { ice: 2 }), cell(1, 6, 'cyan', { ice: 2 }),
      cell(2, 2, 'coral'), cell(2, 3, 'emerald', { ice: 2 }), cell(2, 4, 'emerald', { ice: 2 }), cell(2, 5, 'coral'),
      cell(3, 2, 'berry', { ice: 2 }), cell(3, 5, 'berry', { ice: 2 }),
      cell(4, 2, 'berry', { ice: 2 }), cell(4, 5, 'berry', { ice: 2 }),
      cell(5, 2, 'coral'), cell(5, 3, 'emerald', { ice: 2 }), cell(5, 4, 'emerald', { ice: 2 }), cell(5, 5, 'coral'),
      cell(6, 1, 'cyan', { ice: 2 }), cell(6, 6, 'cyan', { ice: 2 }),
      cell(7, 0, 'amber', { star: true }), cell(7, 7, 'amber', { star: true }),
    ],
  },
  {
    stage: 12,
    title: 'Grand Aurora',
    objectiveType: 'gems',
    targetGems: 10,
    starThresholds: [920, 1450, 2100],
    layout: [
      cell(0, 3, 'cyan', { gem: true }), cell(0, 4, 'cyan', { gem: true }),
      cell(1, 2, 'emerald', { ice: 2 }), cell(1, 5, 'emerald', { ice: 2 }),
      cell(2, 1, 'berry', { gem: true }), cell(2, 3, 'amber', { star: true }), cell(2, 4, 'amber', { star: true }), cell(2, 6, 'berry', { gem: true }),
      cell(3, 0, 'coral', { ice: 2 }), cell(3, 2, 'cobalt', { gem: true }), cell(3, 5, 'cobalt', { gem: true }), cell(3, 7, 'coral', { ice: 2 }),
      cell(4, 0, 'coral', { ice: 2 }), cell(4, 2, 'cobalt', { gem: true }), cell(4, 5, 'cobalt', { gem: true }), cell(4, 7, 'coral', { ice: 2 }),
      cell(5, 1, 'berry', { gem: true }), cell(5, 3, 'amber', { star: true }), cell(5, 4, 'amber', { star: true }), cell(5, 6, 'berry', { gem: true }),
      cell(6, 2, 'emerald', { ice: 2 }), cell(6, 5, 'emerald', { ice: 2 }),
      cell(7, 3, 'cyan', { star: true }), cell(7, 4, 'cyan', { star: true }),
    ],
  },
];

export function getStageConfig(stageNumber: number): AdventureStage {
  if (stageNumber <= ADVENTURE_STAGES.length) {
    return ADVENTURE_STAGES[stageNumber - 1];
  }
  const seed = stageNumber * 37;
  const colors: BlockColor[] = ['coral', 'amber', 'emerald', 'cyan', 'cobalt', 'berry'];
  const isGemStage = stageNumber % 2 === 0;
  const layout: AdventureStage['layout'] = [];
  const used = new Set<string>();
  const targetGems = isGemStage ? Math.min(12, 8 + Math.floor((stageNumber - 12) / 2)) : 0;
  let gemsPlaced = 0;

  for (let i = 0; i < 18; i++) {
    const r = (seed + i * 13) % 8;
    const c = (seed + i * 29 + (i % 3)) % 8;
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    used.add(key);
    const color = colors[(seed + i) % colors.length];
    const gem = isGemStage && gemsPlaced < targetGems && i % 2 === 0;
    const ice: 1 | 2 | undefined = !gem && i % 4 === 1 ? 2 : undefined;
    const star = !gem && !ice && i % 6 === 0;
    if (gem) gemsPlaced++;
    layout.push({ r, c, color, gem, ice, star });
  }

  const targetScore = 2400 + (stageNumber - 11) * 380;
  return {
    stage: stageNumber,
    title: `Stage ${stageNumber}`,
    objectiveType: isGemStage ? 'gems' : 'score',
    targetScore: isGemStage ? undefined : targetScore,
    targetGems: isGemStage ? gemsPlaced : undefined,
    starThresholds: isGemStage
      ? [700, 1200, 1800]
      : [targetScore, Math.round(targetScore * 1.25), Math.round(targetScore * 1.55)],
    layout,
  };
}

/** Deterministic pseudo-random generator for Daily Challenge */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyStage(dateKey: string): AdventureStage {
  const rng = mulberry32(hashString(`snapblock-daily-${dateKey}`));
  const colors: BlockColor[] = ['coral', 'amber', 'emerald', 'cyan', 'cobalt', 'berry'];
  const layout: AdventureStage['layout'] = [];
  const used = new Set<string>();
  const targetGems = 6;
  let gems = 0;
  let stars = 0;

  // Symmetric mirrored pattern for aesthetically pleasing daily boards
  while (layout.length < 16) {
    const r = Math.floor(rng() * 8);
    const c = Math.floor(rng() * 4);
    const mc = 7 - c;
    const key1 = `${r},${c}`;
    const key2 = `${r},${mc}`;
    if (used.has(key1) || used.has(key2)) continue;
    used.add(key1);
    used.add(key2);

    const color = colors[Math.floor(rng() * colors.length)];
    const isGem = gems < targetGems && rng() < 0.48;
    const isIce = !isGem && rng() < 0.32;
    const isStar = !isGem && !isIce && stars < 2 && rng() < 0.45;

    if (isGem) {
      layout.push(cell(r, c, color, { gem: true }));
      layout.push(cell(r, mc, color, { gem: true }));
      gems += 2;
    } else if (isIce) {
      layout.push(cell(r, c, color, { ice: 2 }));
      layout.push(cell(r, mc, color, { ice: 2 }));
    } else if (isStar) {
      layout.push(cell(r, c, color, { star: true }));
      layout.push(cell(r, mc, color, { star: true }));
      stars += 2;
    } else {
      layout.push(cell(r, c, color));
      layout.push(cell(r, mc, color));
    }
  }

  return {
    stage: 0,
    title: 'Daily Challenge',
    dateKey,
    objectiveType: 'gems',
    targetGems: gems,
    starThresholds: [500, 900, 1400],
    layout,
  };
}
