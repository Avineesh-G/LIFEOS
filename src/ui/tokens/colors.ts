/**
 * LifeOS "Pure Black OLED + Liquid Glass" Color Tokens
 * Canvas is pure #000000; glass containers use neutral charcoal water optics,
 * while icons, words, rings, badges, and progress bars shine in vivid per-interface colors.
 */
import { getActiveAccent } from '../../theme/themeColorManager.ts';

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
  surface1: '#121215',
  surface2: '#17171B',
  surface3: '#1F1F25',
  separator: 'rgba(255, 255, 255, 0.07)',
  text1: '#FFFFFF',
  text2: 'rgba(242, 242, 247, 0.78)',
  text3: 'rgba(235, 235, 245, 0.56)',
  fillGlass: 'rgba(22, 22, 26, 0.94)',
  danger: '#FB7185',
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

export const MODULE_TINTS: Record<ModuleKey, string> = {
  home: '#2DD4BF',        // Emerald Teal Ink (matches curved nav bar)
  calendar: '#818CF8',    // Periwinkle Indigo Ink
  gym: '#FFA94D',         // Kinetic Amber Ink
  nutrition: '#4ADE80',   // Botanical Mint Ink
  study: '#A5B4FC',       // Sapphire Ink
  flow: '#818CF8',        // Flow Indigo Ink
  timetable: '#A78BFA',   // Lavender Violet Ink
  spending: '#38BDF8',    // Electric Sky Ink
  outing: '#FB7185',      // Coral Rose Ink
  shopping: '#A3E635',    // Crisp Lime Ink
  tasks: '#60A5FA',       // True Azure Ink
  laundry: '#7DD3FC',     // Powder Ice Ink
  notes: '#F472B6',       // Flamingo Pink Ink
  flashcards: '#C084FC',  // Ultraviolet Ink
  braindump: '#F472B6',   // Flamingo Pink Ink
  transcriber: '#38BDF8', // Electric Sky Ink
  history: '#CBD5E1',     // Titanium Slate Ink
  streak: '#FFA94D',      // Kinetic Amber Ink
  luna: '#C084FC',        // Holographic Iris Ink
  drive: '#7AA2FF',       // Sapphire Blue Ink
  focus: '#FACC15',       // Solar Gold Ink
  journal: '#FDBA74',     // Warm Apricot Ink
  circle: '#E879F9',      // Orchid Violet Ink
  projects: '#2DD4BF',    // Jade Teal Ink
  trips: '#5EEAD4',       // Seafoam Aqua Ink
  decisions: '#22D3EE',   // Cool Cyan Ink
};

export const LUNA_GRADIENT = ['#A855F7', '#C084FC', '#E879F9'];

export function getModuleTint(key?: string | null, _customAccent?: string): string {
  const clean = (key || '').trim().toLowerCase() as ModuleKey;
  if (clean && MODULE_TINTS[clean]) {
    return MODULE_TINTS[clean];
  }
  const active = getActiveAccent();
  return active?.tertiary || active?.secondary || '#93C5FD';
}
