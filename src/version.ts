export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 96,
  versionName: '4.3.0',
  releaseDate: '2026-11-30',
  apkSize: '15.15 MB',
  releaseNotes: "LifeOS v4.3.0 (4.3.0 · Build 96):\n• Redesigned Lent & Borrowed Workspace: Balanced Overall Net Position card, symmetrical To Receive & To Pay cards, unclipped tabs/headers, and compact Warm Brown flow & status filters.\n• Entity Returned Selection Workflow: Tap any ledger person to open the Details & Settlement sheet with explicit Pending / Returned selection, edit fields, and delete — plus 1-tap Pending/Returned status toggle right on each row.\n• Normalized Typography Across All Interfaces & Pop-ups: Refactored mobile root scale (14px), headers, cards, list rows, buttons, steppers, and bottom-sheet modals to clean, normal proportions across all 26 routes.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
