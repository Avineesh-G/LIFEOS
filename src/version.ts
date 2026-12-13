export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 114,
  versionName: '4.6.15',
  releaseDate: '2026-12-13',
  apkSize: '11.93 MB',
  apkSizeBytes: 12505210,
  releaseNotes:
    'LifeOS v4.6.15 (4.6.15 · Build 114):\n• Redesigned Executive Email Brief: Replaced rose/mauve accents with a sharp Obsidian Navy (#0F172A) masthead, crisp white/slate 2×2 KPI scorecard, enclosed PDF dossier strip, and Gmail Light/Dark compatibility.\n• Compact 3-Page Formal PDF Dossier: Overhauled both PDF renderers with a refined Obsidian Graphite & Ice-Blue palette (#090B10 / #121620 / #60A5FA / #34D399 / #FBBF24), cutting the 6+ page layout down to a dense 3-page formal brief.\n• High-Signal Priorities & Visual Polish: Tightened Keep/Adjust takeaways, unified side-by-side Split/Lift/Food/Task tables, and added a high-contrast LifeOS badge across headers.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
