export interface AppVersionConfig {
  versionCode: number;
  versionName: string;
  releaseDate: string;
  releaseNotes: string;
  apkSize?: string;
  apkSizeBytes?: number;
}

export const APP_VERSION: AppVersionConfig = {
  versionCode: 97,
  versionName: '4.4.0',
  releaseDate: '2026-11-30',
  apkSize: '15.15 MB',
  releaseNotes: "LifeOS v4.4.0 (4.4.0 · Build 97):\n• Domain Store Architecture & Zero-Stall Reactivity: Partitioned AppData into an external domain store so navigation chrome and unrelated cards never re-render when logging data.\n• Instant Zero-Lag Taps & Pop-Up Opening: Removed synchronous tap DOM-ripple layout queries and blocking click-frame AudioContext initialization, restored immediate primary tab and sheet transitions, and removed artificial pop-in timers.\n• 120Hz Mobile Scroll Optimization: Added layout/paint containment on cards, cached food-protein lookups, removed residual blur filters and infinite pulse animations, and deferred startup WebGL probing.",
};

export const CURRENT_VERSION_CODE = APP_VERSION.versionCode;
export const CURRENT_VERSION_NAME = APP_VERSION.versionName;
