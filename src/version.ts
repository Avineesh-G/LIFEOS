export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 103,
  versionName: '4.6.4',
  releaseDate: '2026-12-04',
  apkSize: '8.50 MB',
  releaseNotes: "LifeOS v4.6.4 (4.6.4 · Build 103):\n• Unified Light Burgundy Design System: Applied one unified Light Burgundy accent across every interface, sub-interface, pop-up sheet, icon, chart, ring, and notification, paired with subtle Light Burgundy gradients on all borderless OLED cards.\n• Refined Nutrition & Home Cards: Upgraded the Daily Energy Ledger card and segmented progress ring, streamlined Quick Hub into 4 refined tiles, added a long-press full Quote Pop-up on Home, and separated Special Mess items with a thin divider.\n• Decluttered Views With Preserved Workflows: Removed redundant status pills and banners on Home, Nutrition, and Tasks while keeping all hydration alerts, task nudges, and native workflows unchanged.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
