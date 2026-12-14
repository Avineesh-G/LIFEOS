export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 115,
  versionName: '4.6.16',
  releaseDate: '2026-12-14',
  apkSize: '11.93 MB',
  apkSizeBytes: 12505617,
  releaseNotes:
    'LifeOS v4.6.16 (4.6.16 · Build 115):\n• Mobile-First Executive Email Brief: Rebuilt the monthly Gmail template with a 2-row Obsidian Navy masthead, non-wrapping date pill, full-width 5-row metric ledger, and inline What Worked & Priority Focus insights.\n• Brand-New 5-Page Editorial PDF Dossier: Redesigned both PDF renderers into a crisp Light Editorial & Obsidian Navy 5-page report with dedicated full pages for Overview & Heatmap, Training & Strength, Nutrition & Mess, Task Execution & Logistics, and Next-Month Blueprint.\n• Expanded Recommendations & Coaching: Added per-domain coach insights on Pages 2–4, up to 3 strengths & 4 action priorities, 5 calibrated targets, and a 3-column Morning/Training/Evening operating playbook.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
