import { SECTION_ACCENTS, type AppSection } from './sectionSeedColors.ts';

export interface PaletteEntry {
  id: string;
  name: string;
  seed: string;
  onAccent: string;
  textAccent: string;
  darkStrong: string;
  darkTint: string;
  blobCorner: 'top-right' | 'bottom-left' | 'bottom-right' | 'top-left' | 'none';
}

export const MORE_BUTTON_TOKENS = {
  light: {
    fill: '#18181C',
    icon: '#FFFFFF',
  },
  dark: {
    fill: '#E4E4EA',
    icon: '#18181C',
  },
} as const;

export const PALETTE: Record<string, PaletteEntry> = {
  home: {
    id: 'home',
    name: 'Home',
    seed: '#1D63D8',
    onAccent: '#FFFFFF',
    textAccent: '#1E40AF',
    darkStrong: '#2563EB',
    darkTint: '#93C5FD',
    blobCorner: 'top-right',
  },
  gym: {
    id: 'gym',
    name: 'Gym',
    seed: '#B8390B',
    onAccent: '#FFFFFF',
    textAccent: '#9A3412',
    darkStrong: '#C9440D',
    darkTint: '#FFA94D',
    blobCorner: 'bottom-left',
  },
  nutrition: {
    id: 'nutrition',
    name: 'Nutrition',
    seed: '#047857',
    onAccent: '#FFFFFF',
    textAccent: '#065F46',
    darkStrong: '#05825E',
    darkTint: '#4ADE80',
    blobCorner: 'bottom-right',
  },
  finance: {
    id: 'finance',
    name: 'Finance',
    seed: '#0E7490',
    onAccent: '#FFFFFF',
    textAccent: '#155E75',
    darkStrong: '#0D81A0',
    darkTint: '#38BDF8',
    blobCorner: 'top-left',
  },
  study: {
    id: 'study',
    name: 'Study',
    seed: '#4338CA',
    onAccent: '#FFFFFF',
    textAccent: '#3730A3',
    darkStrong: '#5248E8',
    darkTint: '#A5B4FC',
    blobCorner: 'top-right',
  },
  settings: {
    id: 'settings',
    name: 'Settings',
    seed: '#6D28D9',
    onAccent: '#FFFFFF',
    textAccent: '#5B21B6',
    darkStrong: '#7C3AED',
    darkTint: '#C4B5FD',
    blobCorner: 'none',
  },
  history: {
    id: 'history',
    name: 'Work History',
    seed: '#475569',
    onAccent: '#FFFFFF',
    textAccent: '#334155',
    darkStrong: '#5A6B84',
    darkTint: '#CBD5E1',
    blobCorner: 'bottom-right',
  },
  outing: {
    id: 'outing',
    name: 'Outings',
    seed: '#B91C4A',
    onAccent: '#FFFFFF',
    textAccent: '#9F1239',
    darkStrong: '#CB1B4F',
    darkTint: '#FB7185',
    blobCorner: 'top-right',
  },
  streak: {
    id: 'streak',
    name: 'Focus & Streaks',
    seed: '#946200',
    onAccent: '#FFFFFF',
    textAccent: '#7C5200',
    darkStrong: '#9E6800',
    darkTint: '#FACC15',
    blobCorner: 'top-center' as any,
  },
};

export function getInterfaceTokens(interfaceName: string, isDark = true): PaletteEntry {
  const key = (interfaceName || 'home').toLowerCase();
  if (PALETTE[key]) {
    return PALETTE[key];
  }
  const sec = SECTION_ACCENTS[key as AppSection] || SECTION_ACCENTS.home;
  return {
    id: key,
    name: interfaceName || 'Home',
    seed: sec.primary,
    onAccent: '#FFFFFF',
    textAccent: isDark ? sec.tertiary : sec.primary,
    darkStrong: sec.secondary,
    darkTint: sec.tertiary,
    blobCorner: 'top-right',
  };
}

function hexToRgbValues(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function rgbToXyz(r: number, g: number, b: number): [number, number, number] {
  const [sr, sg, sb] = [r / 255, g / 255, b / 255].map((c) =>
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return [
    sr * 0.4124564 + sg * 0.3575761 + sb * 0.1804375,
    sr * 0.2126729 + sg * 0.7151522 + sb * 0.0721750,
    sr * 0.0193339 + sg * 0.1191920 + sb * 0.9503041,
  ];
}

function xyzToLab(x: number, y: number, z: number): [number, number, number] {
  const [fx, fy, fz] = [x / 0.95047, y / 1.0, z / 1.08883].map((t) =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  );
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deltaE(hex1: string, hex2: string): number {
  const [r1, g1, b1] = hexToRgbValues(hex1);
  const [r2, g2, b2] = hexToRgbValues(hex2);
  const [L1, a1, b1Lab] = xyzToLab(...rgbToXyz(r1, g1, b1));
  const [L2, a2, b2Lab] = xyzToLab(...rgbToXyz(r2, g2, b2));
  return Math.sqrt((L1 - L2) ** 2 + (a1 - a2) ** 2 + (b1Lab - b2Lab) ** 2);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgbValues(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrast(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
