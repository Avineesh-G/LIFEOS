export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 99,
  versionName: '4.6.0',
  releaseDate: '2026-12-01',
  apkSize: '15.16 MB',
  releaseNotes: "LifeOS v4.6.0 (4.6.0 · Build 99):\n• Pure Black OLED Liquid Glass & Circular Dock: Purged Warm Brown UI remnants, refined the 4-slot icon-only floating dock with a 1:1 circular water-droplet lens, restored Home section ordering with Daily Motivation Quotes at the top, and unified the Laundry Log Batch header control.\n• Formal Daily Energy Ledger & In-Card Meal Guidance: Redesigned Nutrition with a calibrated 5-segment dial, interactive meal ledger, and green Eat with Protein / red Avoid dot indicators inside every mess meal card.\n• Fast-Track Notifications, Executive Pop-Ups & App Speed: Parallelized notification sync with cleaner messaging, upgraded Saved/Edited/Delete modals into structured HUD cards, and enabled 0ms primary dock switching with faster route pre-warming.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
