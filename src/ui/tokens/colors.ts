/**
 * LifeOS "Pure Black OLED + Liquid Glass" Color Tokens
 * Canvas is pure #000000; glass containers use neutral charcoal water optics,
 * while icons, words, rings, badges, and progress bars shine in vivid per-interface colors.
 */
import { getActiveAccent } from '../../theme/themeColorManager';

export interface ColorTokens {
  canvas: string;
  surface1: string;
  surface2: string;
  surface3: string;
  separator: string;
  text1: string;
  text2: string;
  text3: string;
  fillGlass: string;
  danger: string;
}

export const DARK_COLORS: ColorTokens = {
  canvas: '#000000',
  surface1: '#141416',
  surface2: '#1C1C20',
  surface3: '#26262C',
  separator: 'rgba(255, 255, 255, 0.08)',
  text1: '#FFFFFF',
  text2: 'rgba(242, 242, 247, 0.78)',
  text3: 'rgba(235, 235, 245, 0.56)',
  fillGlass: 'rgba(28, 28, 34, 0.78)',
  danger: '#FF453A',
};

export const LIGHT_COLORS: ColorTokens = {
  canvas: '#F2F2F7',
  surface1: '#FFFFFF',
  surface2: '#E5E5EA',
  surface3: '#D1D1D6',
  separator: '#C6C6C8',
  text1: '#000000',
  text2: 'rgba(60, 60, 67, 0.60)',
  text3: 'rgba(60, 60, 67, 0.30)',
  fillGlass: 'rgba(255, 255, 255, 0.65)',
  danger: '#FF3B30',
};

export type ModuleKey =
  | 'home'
  | 'gym'
  | 'nutrition'
  | 'study'
  | 'flow'
  | 'timetable'
  | 'spending'
  | 'outing'
  | 'shopping'
  | 'tasks'
  | 'laundry'
  | 'notes'
  | 'flashcards'
  | 'braindump'
  | 'transcriber'
  | 'vault'
  | 'history'
  | 'streak'
  | 'luna'
  | 'calendar'
  | 'drive'
  | 'focus'
  | 'journal'
  | 'circle'
  | 'projects'
  | 'trips'
  | 'decisions';

export const MODULE_TINTS: Record<ModuleKey, string> = {
  home: '#0A84FF',        // Crystal Blue
  calendar: '#5E5CE6',    // Indigo
  gym: '#FF453A',         // Coral Red
  nutrition: '#FF9F0A',   // Vibrant Orange
  study: '#64D2FF',       // Sky Cyan
  flow: '#64D2FF',        // Sky Cyan
  timetable: '#5E5CE6',   // Indigo
  spending: '#30D158',    // Emerald Green
  outing: '#40C8E0',      // Ocean Teal
  shopping: '#FF375F',    // Rose Pink
  tasks: '#0A84FF',       // Liquid Blue
  laundry: '#63E6E2',     // Aqua Mint
  notes: '#FFD60A',       // Sun Yellow
  flashcards: '#BF5AF2',  // Orchid Purple
  braindump: '#BF5AF2',   // Orchid Purple
  transcriber: '#FF6B35', // Tangerine
  vault: '#8E7CFF',       // Violet
  history: '#64D2FF',     // Ice Cyan
  streak: '#FF7A45',      // Flame Orange
  luna: '#BF5AF2',        // Electric Purple
  drive: '#0A84FF',       // Crystal Blue
  focus: '#64D2FF',       // Cyan
  journal: '#FFD60A',     // Warm Gold
  circle: '#40C8E0',      // Aqua Teal
  projects: '#0A84FF',    // Cobalt Blue
  trips: '#30D158',       // Pine Emerald
  decisions: '#BF5AF2',   // Violet Purple
};

export const LUNA_GRADIENT = ['#0A84FF', '#BF5AF2', '#FF375F'];

export function getModuleTint(key?: string | null, customAccent?: string): string {
  if (!key) {
    const active = getActiveAccent();
    return customAccent || active.tertiary || active.primary || MODULE_TINTS.home;
  }
  const k = key.toLowerCase() as ModuleKey;
  if (k === 'home' && customAccent) return customAccent;
  return MODULE_TINTS[k] || customAccent || MODULE_TINTS.home;
}
