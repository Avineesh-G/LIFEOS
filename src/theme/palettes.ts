/**
 * Liquid Glass Crystal Color Palettes for LifeOS
 * Pure black OLED canvas paired with vibrant per-interface Liquid Glass accents
 * and zero dull/brown muddy washes.
 */

export interface PaletteDefinition {
  id: string;
  name: string;
  seed: string;
  secondarySeed: string;
  tertiarySeed: string;
  description: string;
  isDefault?: boolean;
}

export const CRYSTAL_BLUE_PALETTE: PaletteDefinition = {
  id: 'crystal-blue',
  name: 'Liquid Crystal',
  seed: '#0A84FF',
  secondarySeed: '#38A3FF',
  tertiarySeed: '#64D2FF',
  description: 'Pure black OLED with per-interface Liquid Glass colors & crystal water optics',
  isDefault: true,
};

export const PALETTES: PaletteDefinition[] = [
  CRYSTAL_BLUE_PALETTE,
  {
    id: 'emerald-mint',
    name: 'Emerald Mint',
    seed: '#30D158',
    secondarySeed: '#40C8E0',
    tertiarySeed: '#63E6E2',
    description: 'Vibrant emerald green to cool mint refraction (#30D158)',
  },
  {
    id: 'indigo-violet',
    name: 'Indigo Violet',
    seed: '#5E5CE6',
    secondarySeed: '#8E7CFF',
    tertiarySeed: '#BF5AF2',
    description: 'Deep electric indigo with luminous violet rim (#5E5CE6)',
  },
  {
    id: 'coral-crimson',
    name: 'Coral Energy',
    seed: '#FF453A',
    secondarySeed: '#FF6961',
    tertiarySeed: '#FF8A80',
    description: 'High-contrast crimson coral Liquid Glass accent (#FF453A)',
  },
  {
    id: 'solar-amber',
    name: 'Solar Amber',
    seed: '#FF9F0A',
    secondarySeed: '#FFB340',
    tertiarySeed: '#FFD60A',
    description: 'Bright citrus amber to golden highlight (#FF9F0A)',
  },
  {
    id: 'rose-magenta',
    name: 'Rose Magenta',
    seed: '#FF375F',
    secondarySeed: '#BF5AF2',
    tertiarySeed: '#FF6482',
    description: 'Electric rose-pink with neon magenta depth (#FF375F)',
  },
];

export const DEFAULT_PALETTE_ID = 'crystal-blue';
export const DEFAULT_THEME_MODE = 'dark' as const;

export function getPaletteById(id?: string): PaletteDefinition {
  if (!id || id === 'warm-brown') return CRYSTAL_BLUE_PALETTE;
  return PALETTES.find((p) => p.id === id) || CRYSTAL_BLUE_PALETTE;
}
