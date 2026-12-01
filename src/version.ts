export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 98,
  versionName: '4.5.0',
  releaseDate: '2026-12-01',
  apkSize: '15.16 MB',
  releaseNotes: "LifeOS v4.5.0 (4.5.0 · Build 98):\n• VIT-AP December 2026 Mess Menu: Updated the full Nutrition mess schedule with December 1–19 menus (Veg & Non-Veg + Special Mess merged cleanly with diet tags & calorie estimates).\n• Resilient Multi-Mirror In-App Updater: Upgraded remote version checks to query both Vercel and GitHub Raw in parallel, always picking the newest Build with automatic fallback APK routing.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
