export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 108,
  versionName: '4.6.9',
  releaseDate: '2026-12-05',
  apkSize: '8.50 MB',
  releaseNotes: "LifeOS v4.6.9 (4.6.9 · Build 108):\n• Live Gmail Delivery & Email Status UI: Activates on-demand previous-month PDF email delivery with Vercel Production Gmail credentials, hardened Firebase service-account key parsing, and clear unwrapped status feedback inside Settings.\n• Default End-of-Month Auto-Dispatch Preserved: Current-month reports remain active by default for automatic month-end delivery on the 1st of next month.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
