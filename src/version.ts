export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 106,
  versionName: '4.6.7',
  releaseDate: '2026-12-05',
  apkSize: '8.50 MB',
  releaseNotes: "LifeOS v4.6.7 (4.6.7 · Build 106):\n• Deployment & Serverless Runtime Fix: Fixed Vercel function configuration schema (includeFiles glob string) and TypeScript ESM import extension rewriting so /api/send-previous-report compiles and runs reliably in production.\n• On-Demand Previous Month Report & Default Auto-Dispatch: Request your full previous-month PDF report in Settings anytime while keeping automatic month-end current-month emails enabled by default.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
