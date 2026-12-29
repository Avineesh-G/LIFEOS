export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 118,
  versionName: '4.6.19',
  releaseDate: '2026-12-29',
  apkSize: '12.52 MB',
  apkSizeBytes: 12517090,
  releaseNotes:
    'LifeOS v4.6.19 (4.6.19 · Build 118):\n• Emerald & Teal Signature Theme: Recolored the curved navigation bar, active spotlight, flowing animated border wave, Ask Luna pill, profile avatar ring, and Home interface preset to a unified Emerald & Teal palette (#0D9488 → #14B8A6 → #2DD4BF).\n• OS Light Mode System Bar Fix: Locked native Android themes and MainActivity/ThemeBridgePlugin to pure dark OLED bars (#040706 with crisp white icons) across all OEMs, even when the phone is in OS Light Mode.\n• MoreHubSheet Bleed-Through & Blink Fix: Added opaque backdrop to Tier-3/budget devices, fixed invalid bg-black/82, removed sheet opacity flicker, simplified non-Tier-1 sheet fills to solid #101014, and added safe-area clamping.\n• Action-First Quick Search & Header Polish: Redesigned GlobalCommandModal with 2×2 Quick-Capture tiles, Recent & Pinned chips, Today at a Glance, and real per-module icons in a 3-column grid; replaced Home top-left Search button with symmetrical Calendar & Sync controls.',
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
