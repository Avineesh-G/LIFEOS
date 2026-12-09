/**
 * Obsidian Liquid Glass Palette Presets for LifeOS
 * Pure black OLED canvas + neutral matte Liquid Glass cards,
 * with distinct high-contrast Chromatic Ink reserved strictly for icons & typography.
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

export const PER_INTERFACE_PALETTE: PaletteDefinition = {
  id: 'obsidian-chromatic-ink',
  name: 'Chromatic Ink (Per-Interface)',
  seed: '#2563EB',
  secondarySeed: '#60A5FA',
  tertiarySeed: '#93C5FD',
  description: 'Neutral Apple Liquid Glass cards with distinct high-contrast icon & font colors per interface',
  isDefault: true,
};

export const LIGHT_BURGUNDY_PALETTE: PaletteDefinition = {
  id: 'light-burgundy',
  name: 'Rose Burgundy Ink',
  seed: '#B54B6B',
  secondarySeed: '#C96180',
  tertiarySeed: '#E28BA4',
  description: 'Light Burgundy chromatic icons & typography on neutral obsidian Liquid Glass',
};

export const CRYSTAL_BLUE_PALETTE: PaletteDefinition = PER_INTERFACE_PALETTE;

export const PALETTES: PaletteDefinition[] = [
  PER_INTERFACE_PALETTE,
  LIGHT_BURGUNDY_PALETTE,
];

export const DEFAULT_PALETTE_ID = 'obsidian-chromatic-ink';
export const DEFAULT_THEME_MODE = 'dark' as const;

export function getPaletteById(id?: string): PaletteDefinition {
  return PALETTES.find((p) => p.id === id) || PER_INTERFACE_PALETTE;
}
