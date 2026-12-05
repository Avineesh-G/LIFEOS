export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 105,
  versionName: '4.6.6',
  releaseDate: '2026-12-05',
  apkSize: '8.50 MB',
  releaseNotes: "LifeOS v4.6.6 (4.6.6 · Build 105):\n• On-Demand Previous Month Analytics Email: Added a dedicated Previous Month Analytics Email section in Settings so you can send the complete previous-month PDF report to your Gmail anytime with one tap.\n• Default End-of-Month Auto-Dispatch Preserved: Current and upcoming month analytics emails remain enabled by default for automatic delivery on the 1st of each month without manual steps.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
