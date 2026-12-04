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

export const LIGHT_BURGUNDY_PALETTE: PaletteDefinition = {
  id: 'light-burgundy',
  name: 'Light Burgundy',
  seed: '#B54B6B',
  secondarySeed: '#C96180',
  tertiarySeed: '#E28BA4',
  description: 'Unified light burgundy accent with delicate gradient cards on pure black OLED',
  isDefault: true,
};

export const CRYSTAL_BLUE_PALETTE: PaletteDefinition = LIGHT_BURGUNDY_PALETTE;

export const PALETTES: PaletteDefinition[] = [LIGHT_BURGUNDY_PALETTE];

export const DEFAULT_PALETTE_ID = 'light-burgundy';
export const DEFAULT_THEME_MODE = 'dark' as const;

export function getPaletteById(_id?: string): PaletteDefinition {
  return LIGHT_BURGUNDY_PALETTE;
}
