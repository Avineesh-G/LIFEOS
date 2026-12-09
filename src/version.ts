export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 109,
  versionName: '4.6.10',
  releaseDate: '2026-12-09',
  apkSize: '8.50 MB',
  releaseNotes:
    'LifeOS v4.6.10 (4.6.10 · Build 109):\n• Apple Liquid Glass & Per-Interface Chromatic Ink: Unified borderless dark obsidian Liquid Glass surfaces with unique vibrant chromatic accents strictly on icons and typography.\n• Anti-Bottleneck Performance Engine: Live Android free-RAM/SoC/onTrimMemory hardware telemetry, domain-scoped stores, partitioned SQLite/IDB writes, async AI history, windowed lists, and tier-governed motion budgets.\n• Refined Navigation, Spacing & Bidirectional Scroll Reveal: Removed bottom nav dark backing, refined active pill indicator, balanced header clearance across all interfaces, added 120 FPS up/down symmetric card scroll-reveal, and added Recent Open Tabs in More Interfaces.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
