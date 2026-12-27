import type { AdventureStage, BlockColor } from './types';

function cells(
  coords: [number, number, BlockColor, boolean?][],
): AdventureStage['layout'] {
  return coords.map(([r, c, color, gem]) => ({ r, c, color, gem }));
}

export const ADVENTURE_STAGES: AdventureStage[] = [
  {
    stage: 1,
    title: 'First Spark',
    objectiveType: 'score',
    targetScore: 450,
    layout: cells([
      [3, 2, 'cyan'], [3, 3, 'cyan'], [3, 4, 'cyan'], [3, 5, 'cyan'],
      [4, 2, 'amber'], [4, 3, 'amber'], [4, 4, 'amber'], [4, 5, 'amber'],
    ]),
  },
  {
    stage: 2,
    title: 'Emerald Cross',
    objectiveType: 'gems',
    targetGems: 4,
    layout: cells([
      [1, 3, 'emerald', true], [1, 4, 'cobalt'],
      [3, 1, 'emerald', true], [3, 6, 'emerald', true],
      [6, 3, 'cobalt'], [6, 4, 'emerald', true],
      [3, 3, 'cyan'], [3, 4, 'cyan'], [4, 3, 'cyan'], [4, 4, 'cyan'],
    ]),
  },
  {
    stage: 3,
    title: 'Twin Pillars',
    objectiveType: 'score',
    targetScore: 900,
    layout: cells([
      [1, 1, 'coral'], [2, 1, 'coral'], [3, 1, 'coral'], [4, 1, 'coral'], [5, 1, 'coral'],
      [1, 6, 'cobalt'], [2, 6, 'cobalt'], [3, 6, 'cobalt'], [4, 6, 'cobalt'], [5, 6, 'cobalt'],
      [6, 2, 'amber'], [6, 3, 'amber'], [6, 4, 'amber'], [6, 5, 'amber'],
    ]),
  },
  {
    stage: 4,
    title: 'Ruby Vault',
    objectiveType: 'gems',
    targetGems: 6,
    layout: cells([
      [1, 1, 'coral', true], [1, 2, 'amber'], [1, 5, 'amber'], [1, 6, 'coral', true],
      [2, 1, 'amber'], [2, 6, 'amber'],
      [3, 3, 'coral', true], [3, 4, 'coral', true],
      [5, 1, 'cyan'], [5, 6, 'cyan'],
      [6, 1, 'coral', true], [6, 2, 'cyan'], [6, 5, 'cyan'], [6, 6, 'coral', true],
    ]),
  },
  {
    stage: 5,
    title: 'Sunburst',
    objectiveType: 'score',
    targetScore: 1350,
    layout: cells([
      [0, 3, 'amber'], [0, 4, 'amber'],
      [1, 2, 'coral'], [1, 5, 'coral'],
      [2, 1, 'amber'], [2, 6, 'amber'],
      [3, 0, 'coral'], [3, 3, 'emerald'], [3, 4, 'emerald'], [3, 7, 'coral'],
      [4, 0, 'coral'], [4, 3, 'emerald'], [4, 4, 'emerald'], [4, 7, 'coral'],
      [5, 1, 'amber'], [5, 6, 'amber'],
      [6, 2, 'coral'], [6, 5, 'coral'],
      [7, 3, 'amber'], [7, 4, 'amber'],
    ]),
  },
  {
    stage: 6,
    title: 'Crystal Ring',
    objectiveType: 'gems',
    targetGems: 8,
    layout: cells([
      [1, 2, 'cyan', true], [1, 3, 'cobalt'], [1, 4, 'cobalt'], [1, 5, 'cyan', true],
      [2, 1, 'cyan', true], [2, 6, 'cyan', true],
      [3, 1, 'cobalt'], [3, 6, 'cobalt'],
      [4, 1, 'cobalt'], [4, 6, 'cobalt'],
      [5, 1, 'cyan', true], [5, 6, 'cyan', true],
      [6, 2, 'cyan', true], [6, 3, 'cobalt'], [6, 4, 'cobalt'], [6, 5, 'cyan', true],
    ]),
  },
  {
    stage: 7,
    title: 'Checker Loft',
    objectiveType: 'score',
    targetScore: 1700,
    layout: cells([
      [1, 1, 'berry'], [1, 3, 'berry'], [1, 5, 'berry'],
      [2, 2, 'cyan'], [2, 4, 'cyan'], [2, 6, 'cyan'],
      [3, 1, 'berry'], [3, 3, 'berry'], [3, 5, 'berry'],
      [4, 2, 'cyan'], [4, 4, 'cyan'], [4, 6, 'cyan'],
      [5, 1, 'berry'], [5, 3, 'berry'], [5, 5, 'berry'],
      [6, 2, 'cyan'], [6, 4, 'cyan'], [6, 6, 'cyan'],
    ]),
  },
  {
    stage: 8,
    title: 'Prism Steps',
    objectiveType: 'gems',
    targetGems: 8,
    layout: cells([
      [0, 0, 'amber', true], [0, 1, 'coral'],
      [1, 1, 'amber', true], [1, 2, 'coral'],
      [2, 2, 'emerald', true], [2, 3, 'cyan'],
      [3, 3, 'emerald', true], [3, 4, 'cyan'],
      [4, 4, 'cobalt', true], [4, 5, 'berry'],
      [5, 5, 'cobalt', true], [5, 6, 'berry'],
      [6, 6, 'coral', true], [6, 7, 'amber'],
      [7, 7, 'coral', true],
    ]),
  },
];

export function getStageConfig(stageNumber: number): AdventureStage {
  if (stageNumber <= ADVENTURE_STAGES.length) {
    return ADVENTURE_STAGES[stageNumber - 1];
  }
  // Procedural endless Adventure stages beyond stage 8
  const seed = stageNumber * 37;
  const colors: BlockColor[] = ['coral', 'amber', 'emerald', 'cyan', 'cobalt', 'berry'];
  const isGemStage = stageNumber % 2 === 0;
  const layout: AdventureStage['layout'] = [];
  const used = new Set<string>();
  const targetGems = isGemStage ? Math.min(10, 6 + Math.floor((stageNumber - 8) / 2)) : 0;
  let gemsPlaced = 0;

  for (let i = 0; i < 16; i++) {
    const r = (seed + i * 13) % 8;
    const c = (seed + i * 29 + (i % 3)) % 8;
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    used.add(key);
    const color = colors[(seed + i) % colors.length];
    const gem = isGemStage && gemsPlaced < targetGems && i % 2 === 0;
    if (gem) gemsPlaced++;
    layout.push({ r, c, color, gem });
  }

  return {
    stage: stageNumber,
    title: `Stage ${stageNumber}`,
    objectiveType: isGemStage ? 'gems' : 'score',
    targetScore: isGemStage ? undefined : 1600 + (stageNumber - 7) * 350,
    targetGems: isGemStage ? gemsPlaced : undefined,
    layout,
  };
}
