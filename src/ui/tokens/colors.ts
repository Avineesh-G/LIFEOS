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
  danger: '#D6708D',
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

const UNIFIED_BURGUNDY = '#B54B6B';
const UNIFIED_BURGUNDY_TEXT = '#E28BA4';

export const MODULE_TINTS: Record<ModuleKey, string> = {
  home: UNIFIED_BURGUNDY,
  calendar: UNIFIED_BURGUNDY,
  gym: UNIFIED_BURGUNDY,
  nutrition: UNIFIED_BURGUNDY,
  study: UNIFIED_BURGUNDY,
  flow: UNIFIED_BURGUNDY,
  timetable: UNIFIED_BURGUNDY,
  spending: UNIFIED_BURGUNDY,
  outing: UNIFIED_BURGUNDY,
  shopping: UNIFIED_BURGUNDY,
  tasks: UNIFIED_BURGUNDY,
  laundry: UNIFIED_BURGUNDY,
  notes: UNIFIED_BURGUNDY,
  flashcards: UNIFIED_BURGUNDY,
  braindump: UNIFIED_BURGUNDY,
  transcriber: UNIFIED_BURGUNDY,
  history: UNIFIED_BURGUNDY,
  streak: UNIFIED_BURGUNDY,
  luna: UNIFIED_BURGUNDY,
  drive: UNIFIED_BURGUNDY,
  focus: UNIFIED_BURGUNDY,
  journal: UNIFIED_BURGUNDY,
  circle: UNIFIED_BURGUNDY,
  projects: UNIFIED_BURGUNDY,
  trips: UNIFIED_BURGUNDY,
  decisions: UNIFIED_BURGUNDY,
};

export const LUNA_GRADIENT = ['#B54B6B', '#C96180', '#E28BA4'];

export function getModuleTint(_key?: string | null, _customAccent?: string): string {
  return UNIFIED_BURGUNDY_TEXT;
}
