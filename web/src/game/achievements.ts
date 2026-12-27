import type { AchievementDef, AchievementId } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_clear',
    title: 'First Burst',
    description: 'Clear your first full row or column.',
  },
  {
    id: 'double_clear',
    title: 'Double Trouble',
    description: 'Clear 2 lines in a single move.',
  },
  {
    id: 'triple_clear',
    title: 'Chain Reaction',
    description: 'Clear 3 or more lines at once.',
  },
  {
    id: 'combo_5',
    title: 'Streak Master',
    description: 'Reach a ×5 combo streak.',
  },
  {
    id: 'fever_ignite',
    title: 'On Fire',
    description: 'Trigger double-score Fever mode.',
  },
  {
    id: 'all_clear',
    title: 'Clean Sweep',
    description: 'Wipe the entire 8×8 grid empty.',
  },
  {
    id: 'lines_100',
    title: 'Century Club',
    description: 'Clear 100 total lines across games.',
  },
  {
    id: 'score_3000',
    title: 'High Roller',
    description: 'Score 3,000 points in one run.',
  },
];

export function getAchievementById(id: AchievementId): AchievementDef {
  return ACHIEVEMENTS.find((a) => a.id === id) ?? ACHIEVEMENTS[0];
}
