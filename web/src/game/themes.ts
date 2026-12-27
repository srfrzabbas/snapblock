import type { ThemeId } from './types';

export interface GameTheme {
  id: ThemeId;
  label: string;
  isLight: boolean;
  backdrop: string;
  dotColor: string;
  boardBg: string;
  boardBorder: string;
  cellEmpty: string;
  surface: string;
  surfaceBorder: string;
  surfaceHover: string;
  swatch: string;
  accent: string;
}

export const GAME_THEMES: Record<ThemeId, GameTheme> = {
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    isLight: false,
    backdrop: 'radial-gradient(circle at 50% 0%, #243352 0%, #152036 52%, #0F1727 100%)',
    dotColor: '#cbd5e1',
    boardBg: 'rgba(13, 20, 34, 0.95)',
    boardBorder: 'rgba(71, 85, 105, 0.6)',
    cellEmpty: '#18233A',
    surface: 'rgba(24, 35, 58, 0.85)',
    surfaceBorder: 'rgba(71, 85, 105, 0.5)',
    surfaceHover: 'rgba(30, 44, 71, 0.92)',
    swatch: '#1E2B48',
    accent: '#FBBF24',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    isLight: false,
    backdrop: 'radial-gradient(circle at 50% 0%, #194A3B 0%, #0E2B23 55%, #091B16 100%)',
    dotColor: '#a7f3d0',
    boardBg: 'rgba(7, 24, 19, 0.95)',
    boardBorder: 'rgba(52, 211, 153, 0.3)',
    cellEmpty: '#123329',
    surface: 'rgba(18, 51, 41, 0.85)',
    surfaceBorder: 'rgba(52, 211, 153, 0.25)',
    surfaceHover: 'rgba(24, 66, 53, 0.92)',
    swatch: '#164638',
    accent: '#FCD34D',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    isLight: false,
    backdrop: 'radial-gradient(circle at 50% 0%, #27272E 0%, #141418 55%, #0B0B0E 100%)',
    dotColor: '#d4d4d8',
    boardBg: 'rgba(12, 12, 15, 0.96)',
    boardBorder: 'rgba(82, 82, 91, 0.55)',
    cellEmpty: '#1E1E24',
    surface: 'rgba(30, 30, 36, 0.88)',
    surfaceBorder: 'rgba(82, 82, 91, 0.45)',
    surfaceHover: 'rgba(42, 42, 50, 0.94)',
    swatch: '#1E1E24',
    accent: '#FBBF24',
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    isLight: true,
    backdrop: 'radial-gradient(circle at 50% 0%, #FFFFFF 0%, #E8EEF6 60%, #DAE2EE 100%)',
    dotColor: '#475569',
    boardBg: 'rgba(203, 213, 225, 0.9)',
    boardBorder: 'rgba(148, 163, 184, 0.65)',
    cellEmpty: '#DCE4EE',
    surface: 'rgba(255, 255, 255, 0.88)',
    surfaceBorder: 'rgba(148, 163, 184, 0.48)',
    surfaceHover: 'rgba(241, 245, 249, 0.96)',
    swatch: '#E5ECF5',
    accent: '#D97706',
  },
};

export const THEME_ORDER: ThemeId[] = ['midnight', 'emerald', 'obsidian', 'daylight'];
